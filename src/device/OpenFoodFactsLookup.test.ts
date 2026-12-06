import { OpenFoodFactsLookup } from './OpenFoodFactsLookup';

/** A 200 whose body is Open Food Facts' status 0, which reads as not known. */
const answered = () => new Response('{"status":0}', { status: 200 });

describe('OpenFoodFactsLookup', () => {
  afterEach(() => jest.restoreAllMocks());

  it('asks Open Food Facts for the product, its name and nutriments, with the User-Agent', async () => {
    // Given the network, which answers whatever is asked
    let asked: { url: string; userAgent: string | null } | undefined;
    jest.spyOn(global, 'fetch').mockImplementation(async (url, init) => {
      asked = { url: String(url), userAgent: new Headers(init?.headers).get('User-Agent') };
      return answered();
    });

    // When Nutella's barcode is looked up
    await new OpenFoodFactsLookup().lookUp('3017620422003', new AbortController().signal);

    // Then the request is for its product's name and nutriments, naming the app and where it lives
    expect(asked).toEqual({
      url: 'https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=product_name,nutriments',
      userAgent: 'MacroPilot/1.0 (https://github.com/skrymer/MacroPilot)',
    });
  });

  it.each([
    [
      200,
      '{"status":1,"product":{"product_name":"Nutella","nutriments":{"proteins_100g":6.3}}}',
      'found',
    ],
    [404, '', 'not known'],
  ])('reads a %s by its status and body', async (status, body, kind) => {
    // Given the network, answering with that status and body
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(body, { status }));

    // When Nutella's barcode is looked up
    const answer = await new OpenFoodFactsLookup().lookUp(
      '3017620422003',
      new AbortController().signal,
    );

    // Then the answer is as Open Food Facts gave it: Nutella found, or not known
    expect(answer.kind).toBe(kind);
  });

  it.each([429, 500])('gives no answer on a %s, whatever its body says', async (status) => {
    // Given the network, answering with that status and a body that reads as status 0
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"status":0}', { status }));

    // When Nutella's barcode is looked up
    const answer = await new OpenFoodFactsLookup().lookUp(
      '3017620422003',
      new AbortController().signal,
    );

    // Then there is no answer: a refusal or a fault says nothing of the product
    expect(answer).toEqual({ kind: 'no answer' });
  });

  it('gives up on a request after 8 seconds, with no answer', async () => {
    // Given a network that never answers, and only ends a request aborted
    jest.useFakeTimers();
    let ended = false;
    jest.spyOn(global, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            ended = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    // When Nutella's barcode is looked up, and 7.999 seconds then 8 seconds pass
    const answer = new OpenFoodFactsLookup().lookUp('3017620422003', new AbortController().signal);
    jest.advanceTimersByTime(7999);
    const endedEarly = ended;
    jest.advanceTimersByTime(1);

    // Then the request still stood at 7.999 seconds, and at 8 it ended with no answer
    expect([endedEarly, ended]).toEqual([false, true]);
    await expect(answer).resolves.toEqual({ kind: 'no answer' });
    jest.useRealTimers();
  });

  it('ends the request with no answer when the caller aborts it, as leaving Add food does', async () => {
    // Given a network that never answers, and only ends a request aborted
    let ended = false;
    jest.spyOn(global, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            ended = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const leaving = new AbortController();

    // When Nutella's barcode is looked up, and the caller aborts
    const answer = new OpenFoodFactsLookup().lookUp('3017620422003', leaving.signal);
    leaving.abort();

    // Then the request ended, with no answer
    expect(ended).toBe(true);
    await expect(answer).resolves.toEqual({ kind: 'no answer' });
  });

  it('leaves no timer behind once Open Food Facts has answered', async () => {
    // Given the clock under the test's hand, and a network that answers at once
    jest.useFakeTimers();
    jest.spyOn(global, 'fetch').mockResolvedValue(answered());

    // When Nutella's barcode is looked up, and answered
    await new OpenFoodFactsLookup().lookUp('3017620422003', new AbortController().signal);

    // Then no 8-second timer is still waiting
    expect(jest.getTimerCount()).toBe(0);
    jest.useRealTimers();
  });

  it('asks nothing for a lookup already cancelled when it begins', async () => {
    // Given the network, which counts the requests made, and Add food already left
    let asked = 0;
    jest.spyOn(global, 'fetch').mockImplementation(async () => {
      asked += 1;
      return answered();
    });
    const leaving = new AbortController();
    leaving.abort();

    // When Nutella's barcode is looked up
    const answer = await new OpenFoodFactsLookup().lookUp('3017620422003', leaving.signal);

    // Then no request was made, and there is no answer
    expect(asked).toBe(0);
    expect(answer).toEqual({ kind: 'no answer' });
  });

  it('gives no answer when the network fails, and throws nothing', async () => {
    // Given a phone with no network, where the request fails
    jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    // When Nutella's barcode is looked up
    const answer = await new OpenFoodFactsLookup().lookUp(
      '3017620422003',
      new AbortController().signal,
    );

    // Then there is no answer
    expect(answer).toEqual({ kind: 'no answer' });
  });
});
