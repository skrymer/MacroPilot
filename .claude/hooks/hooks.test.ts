import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const LINT = path.join(__dirname, 'lint-edited-file.sh');
const PROBITY = path.join(__dirname, 'probity.sh');
const GUARD = path.join(__dirname, 'bash-write-guard.sh');
const GATE = path.join(__dirname, 'gate-pipe-guard.sh');
const CONFIG = path.join(__dirname, '../../probity.config.ts');

/**
 * The environment without git's own variables, which a git hook sets and git obeys over the working
 * directory: the throwaway checkouts below would otherwise act on the real repo.
 */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/** What every throwaway checkout's `src/a.ts` starts as. */
const ORIGINAL = 'export const a = 1;\n';

/** A fresh directory. */
const directory = (name: string) => mkdtempSync(path.join(tmpdir(), `${name}-`));

/**
 * A git checkout holding `src/a.ts`, and in `node_modules/.bin` each named tool as a stand-in that
 * reports where it ran, what CLAUDE_PROJECT_DIR it saw and what it was handed, and refuses.
 */
const checkout = (tools: string[]) => {
  const root = directory('checkout');
  spawnSync('git', ['init', '-q'], { cwd: root, env: ISOLATED });
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/a.ts'), ORIGINAL);
  mkdirSync(path.join(root, 'node_modules/.bin'), { recursive: true });
  for (const tool of tools) {
    standIn(
      root,
      tool,
      `echo "${tool} ran in $PWD for $CLAUDE_PROJECT_DIR with $* <$(cat)>" >&2\nexit 2`,
    );
  }
  return root;
};

/** Installs `body` as the bash script `node_modules/.bin/<name>` in `root`. */
const standIn = (root: string, name: string, body: string) => {
  const bin = path.join(root, 'node_modules/.bin', name);
  writeFileSync(bin, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(bin, 0o755);
};

/** Runs a hook script as Claude Code does: `input` on stdin, from a session in `projectDir`. */
const runHook = (
  script: string,
  args: string[],
  input: string,
  projectDir: string,
  env: Record<string, string> = {},
) =>
  spawnSync(script, args, {
    cwd: projectDir,
    input,
    env: { ...ISOLATED, CLAUDE_PROJECT_DIR: projectDir, ...env },
    encoding: 'utf8',
  });

/** Runs a hook on an Edit of `filePath`, from a session in `projectDir`. */
const hook = (script: string, filePath: string, projectDir: string) => {
  const input = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: filePath } });
  const { status, stderr } = runHook(script, [], input, projectDir);
  return { status, stderr, input };
};

describe('lint-edited-file.sh', () => {
  it('lints a file with the ESLint of the checkout it is in, not the session’s', () => {
    // Given a file in a worktree, edited from a session started in another checkout
    const worktree = checkout(['eslint']);
    const session = checkout(['eslint']);

    // When the hook runs on it
    const { status, stderr } = hook(LINT, path.join(worktree, 'src/a.ts'), session);

    // Then the worktree's own ESLint linted it, from the worktree's root
    expect(status).toBe(2);
    expect(stderr).toContain(`eslint ran in ${worktree} for`);
  });

  it('says so, rather than passing, when the file’s checkout has no ESLint', () => {
    // Given a file in a checkout where npm ci has not run
    const worktree = checkout([]);

    // When the hook runs on it
    const { status, stderr } = hook(LINT, path.join(worktree, 'src/a.ts'), checkout(['eslint']));

    // Then the edit is reported as unlinted
    expect(status).toBe(2);
    expect(stderr).toContain(`No ESLint in ${worktree}`);
  });

  it('hands back an edit Prettier would format, checked and never rewritten', () => {
    // Given a checkout whose ESLint passes and whose Prettier finds the file unformatted
    const root = checkout([]);
    standIn(root, 'eslint', 'exit 0');
    standIn(root, 'prettier', 'echo "prettier ran with $*" >&2\nexit 1');

    // When the hook runs on an edit there
    const { status, stderr } = hook(LINT, path.join(root, 'src/a.ts'), root);

    // Then it is handed back, Prettier having only checked it
    expect(status).toBe(2);
    expect(stderr).toContain('prettier ran with --check');
    expect(readFileSync(path.join(root, 'src/a.ts'), 'utf8')).toBe(ORIGINAL);
  });

  it('checks the formatting of a document too, which ESLint does not lint', () => {
    // Given an edited document in a checkout whose Prettier finds it unformatted
    const root = checkout(['eslint']);
    standIn(root, 'prettier', 'echo "prettier ran with $*" >&2\nexit 1');
    writeFileSync(path.join(root, 'DESIGN.md'), '# Trim\n');

    // When the hook runs on it
    const { status, stderr } = hook(LINT, path.join(root, 'DESIGN.md'), root);

    // Then Prettier checked it, and ESLint was not asked
    expect(status).toBe(2);
    expect(stderr).toContain('prettier ran with --check');
    expect(stderr).not.toContain('eslint ran');
  });

  it('says to write a stub first when a test imports a module that does not exist yet', () => {
    // Given a checkout whose ESLint reports a test's import as unresolved
    const root = checkout([]);
    standIn(
      root,
      'eslint',
      `echo "1:30  error  Unable to resolve path to module './b'  import/no-unresolved"\nexit 1`,
    );
    writeFileSync(path.join(root, 'src/b.test.ts'), "import { b } from './b';\n");

    // When the hook runs on that test
    const { status, stderr } = hook(LINT, path.join(root, 'src/b.test.ts'), root);

    // Then it says the next write is a stub the assertion rejects
    expect(status).toBe(2);
    expect(stderr).toContain('stub');
  });
});

/** Every hook command `.claude/settings.json` configures, as Claude Code runs it. */
const configuredCommands = (): string[] => {
  const settings = JSON.parse(readFileSync(path.join(__dirname, '../settings.json'), 'utf8')) as {
    hooks: Record<string, { hooks: { command: string }[] }[]>;
  };
  return Object.values(settings.hooks).flatMap((matchers) =>
    matchers.flatMap((matcher) => matcher.hooks.map((hook) => hook.command)),
  );
};

describe('.claude/settings.json', () => {
  it('registers test-guard.sh, before probity judges the write', () => {
    // Given the guard on writes to committed tests

    // When the configured hooks are listed
    const commands = configuredCommands();

    // Then it is among them, ahead of probity
    const guard = commands.findIndex((command) => command.includes('test-guard.sh'));
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(commands.findIndex((command) => command.includes('probity.sh')));
  });

  it.each(['bash-write-guard.sh', 'gate-pipe-guard.sh'])('registers %s', (script) => {
    // Given a guard on Bash

    // When the configured hooks are listed
    const commands = configuredCommands().join('\n');

    // Then it is among them
    expect(commands).toContain(script);
  });

  it('tells a session resumed after a compaction that every file is unread', () => {
    // Given the hooks Claude Code runs when a compacted session starts again
    const settings = JSON.parse(readFileSync(path.join(__dirname, '../settings.json'), 'utf8')) as {
      hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]>;
    };
    const compact = (settings.hooks.SessionStart ?? [])
      .filter(({ matcher }) => matcher === 'compact')
      .flatMap(({ hooks }) => hooks.map(({ command }) => command));

    // When each runs
    const said = compact
      .map(
        (command) =>
          spawnSync('bash', ['-c', command], {
            cwd: directory('session'),
            input: '{}',
            env: { ...ISOLATED, CLAUDE_PROJECT_DIR: path.join(__dirname, '../..') },
            encoding: 'utf8',
          }).stdout,
      )
      .join('\n');

    // Then the session is told every file is unread, so it Reads one before its Edit
    expect(said).toContain('every file is unread');
  });

  it('runs stale-checkout.sh when a session starts, resumes or is compacted', () => {
    // Given the hooks Claude Code runs when a session starts
    const settings = JSON.parse(readFileSync(path.join(__dirname, '../settings.json'), 'utf8')) as {
      hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]>;
    };

    // When the matchers that run stale-checkout.sh are listed
    const matchers = (settings.hooks.SessionStart ?? [])
      .filter(({ hooks }) => hooks.some(({ command }) => command.includes('stale-checkout.sh')))
      .map(({ matcher }) => matcher);

    // Then it runs on all three
    expect(matchers).toEqual(['startup|resume|compact']);
  });

  it.each(configuredCommands())(
    'shows only its script and a refusal, so a refusal does not read as a missing hook: %s',
    (command) => {
      // Given a configured hook command

      // When it is read, as Claude Code prints it over every refusal

      // Then it is the script's path, its argument, and a refusal when it cannot run
      expect(command).toMatch(
        /^"\$\{CLAUDE_PROJECT_DIR\}\/\.claude\/hooks\/[a-z-]+\.sh"( pre| post)? \|\| exit 2$/,
      );
    },
  );

  it.each(configuredCommands())(
    'refuses, rather than letting the tool call through, when its script is gone: %s',
    (command) => {
      // Given the session's project directory gone, as when its worktree is removed mid-session
      const projectDir = path.join(directory('removed'), 'worktree');

      // When Claude Code runs the hook command
      const { status, stderr } = spawnSync('bash', ['-c', command], {
        cwd: directory('session'),
        input: '{}',
        env: { ...ISOLATED, CLAUDE_PROJECT_DIR: projectDir },
        encoding: 'utf8',
      });

      // Then it refuses, naming the script that is not there
      expect(status).toBe(2);
      expect(stderr).toMatch(
        new RegExp(`${projectDir}/\\.claude/hooks/[a-z-]+\\.sh: No such file or directory`),
      );
    },
  );

  it.each(configuredCommands())(
    'runs its script, with its arguments and the tool call, when the script is there: %s',
    (command) => {
      // Given a project whose hook scripts each report what they were handed, and allow
      const projectDir = directory('project');
      mkdirSync(path.join(projectDir, '.claude/hooks'), { recursive: true });
      for (const script of [
        'test-guard.sh',
        'probity.sh',
        'bash-write-guard.sh',
        'gate-pipe-guard.sh',
        'lint-edited-file.sh',
        'session-end.sh',
        'after-compact.sh',
        'stale-checkout.sh',
      ]) {
        const file = path.join(projectDir, '.claude/hooks', script);
        writeFileSync(file, `#!/usr/bin/env bash\necho "${script} $* <$(cat)>" >&2\n`);
        chmodSync(file, 0o755);
      }

      // When Claude Code runs the hook command
      const { status, stderr } = spawnSync('bash', ['-c', command], {
        cwd: projectDir,
        input: '{"tool_name":"Edit"}',
        env: { ...ISOLATED, CLAUDE_PROJECT_DIR: projectDir },
        encoding: 'utf8',
      });

      // Then the script ran, handed the tool call, and its verdict stands
      expect(status).toBe(0);
      expect(stderr).toMatch(/\.sh (pre|post)? <\{"tool_name":"Edit"\}>/);
    },
  );
});

describe('probity.sh', () => {
  it('judges a file with the probity of the checkout it is in, run from there, handed the tool call', () => {
    // Given a file in a worktree, edited from a session started in another checkout
    const worktree = checkout(['probity']);
    const session = checkout(['probity']);

    // When the hook runs on it
    const { status, stderr, input } = hook(PROBITY, path.join(worktree, 'src/a.ts'), session);

    // Then the worktree's own probity judged it, from the worktree, handed the tool call whole
    expect(status).toBe(2);
    expect(stderr).toContain(`probity ran in ${worktree} for`);
    expect(stderr).toContain(`with --agent claude-code <${input}>`);
  });

  it('finds the checkout of a file being created in a directory that does not exist yet', () => {
    // Given a new file in a worktree, under a directory the write will create
    const worktree = checkout(['probity']);

    // When the hook runs on it
    const { stderr } = hook(PROBITY, path.join(worktree, 'src/new/b.ts'), checkout(['probity']));

    // Then the worktree's probity judged it
    expect(stderr).toContain(`probity ran in ${worktree} for`);
  });

  it('refuses the edit, rather than letting it through unjudged, when the checkout has no probity', () => {
    // Given a file in a checkout where npm ci has not run
    const worktree = checkout([]);

    // When the hook runs on it
    const { status, stderr } = hook(
      PROBITY,
      path.join(worktree, 'src/a.ts'),
      checkout(['probity']),
    );

    // Then the edit is refused, saying why
    expect(status).toBe(2);
    expect(stderr).toContain(`No probity in ${worktree}`);
  });

  it('refuses the edit, rather than letting it through unjudged, when probity itself fails', () => {
    // Given a checkout whose probity crashes, as a missing API key or a broken install would
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity: boom" >&2\nexit 1');

    // When the hook runs on an edit there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.ts'), worktree);

    // Then the edit is refused, with probity's own words and why
    expect(status).toBe(2);
    expect(stderr).toContain('probity: boom');
    expect(stderr).toContain('probity failed (exit 1)');
  });

  it('refuses a write using what it does not import before probity is asked (#291)', () => {
    // Given a checkout whose undefined-names check refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/undefined-names.mjs'),
      'console.error("src/a.ts would use what it does not import"); process.exit(2);\n',
    );

    // When the hook runs on an edit there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.ts'), worktree);

    // Then it is refused with the check's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('would use what it does not import');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses a write of two new tests before probity is asked (#395)', () => {
    // Given a checkout whose one-new-test check refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/one-new-test.mjs'),
      'console.error("send one new test at a time"); process.exit(2);\n',
    );

    // When the hook runs on a write there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.test.ts'), worktree);

    // Then it is refused with the check's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('send one new test at a time');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses a new test before probity is asked while the branch holds a copy it added (#390)', () => {
    // Given a checkout whose duplication gate refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/duplication-gate.mjs'),
      'console.error("fold each copy into one first"); process.exit(2);\n',
    );

    // When the hook runs on a write there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.ts'), worktree);

    // Then it is refused with the gate's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('fold each copy into one first');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses a new screen before probity is asked while DESIGN.md is unread (#389)', () => {
    // Given a checkout whose DESIGN.md check refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/design-read.mjs'),
      'console.error("read DESIGN.md whole first"); process.exit(2);\n',
    );

    // When the hook runs on a write there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.ts'), worktree);

    // Then it is refused with the check's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('read DESIGN.md whole first');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses a screen test before probity is asked while the testing skill is unloaded', () => {
    // Given a checkout whose testing-skill check refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/testing-skill.mjs'),
      'console.error("load the testing skill first"); process.exit(2);\n',
    );

    // When the hook runs on a write there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.test.tsx'), worktree);

    // Then it is refused with the check's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('load the testing skill first');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses a whole function before probity is asked when its only red was its absence', () => {
    // Given a checkout whose stub-first check refuses, and whose probity reports that it ran
    const worktree = checkout([]);
    standIn(worktree, 'probity', 'echo "probity ran" >&2\nexit 0');
    mkdirSync(path.join(worktree, '.claude/hooks'), { recursive: true });
    writeFileSync(
      path.join(worktree, '.claude/hooks/stub-first.mjs'),
      'console.error("send the stub first"); process.exit(2);\n',
    );

    // When the hook runs on a write there
    const { status, stderr } = hook(PROBITY, path.join(worktree, 'src/a.ts'), worktree);

    // Then it is refused with the check's words, and probity is not asked
    expect(status).toBe(2);
    expect(stderr).toContain('send the stub first');
    expect(stderr).not.toContain('probity ran');
  });

  /**
   * A transcript whose one message made two edits, `first` and `second`, each line one content block as
   * Claude Code writes it, and a checkout whose probity refuses `src/a.ts` alone.
   */
  const message = () => {
    const root = checkout([]);
    standIn(
      root,
      'probity',
      'input="$(cat)"; echo "probity ran" >&2; case "$input" in *src/a.ts*) exit 2 ;; esac; exit 0',
    );
    const transcript = path.join(directory('transcript'), 'session.jsonl');
    const block = (id: string) =>
      JSON.stringify({
        type: 'assistant',
        message: { id: 'msg_1', content: [{ type: 'tool_use', id, name: 'Edit' }] },
      });
    writeFileSync(transcript, `${block('first')}\n${block('second')}\n`);
    const edit = (id: string, file: string) =>
      runHook(
        PROBITY,
        [],
        JSON.stringify({
          session_id: randomUUID(),
          transcript_path: transcript,
          tool_name: 'Edit',
          tool_use_id: id,
          tool_input: { file_path: path.join(root, file) },
        }),
        root,
      );
    return { root, transcript, edit };
  };

  it('refuses an edit sent in the same message as one it refused, unjudged', () => {
    // Given a message of two edits, the first refused
    const { edit } = message();
    edit('first', 'src/a.ts');

    // When the hook runs on the second
    const { status, stderr } = edit('second', 'src/b.ts');

    // Then it is refused without being judged, saying why
    expect(status).toBe(2);
    expect(stderr).not.toContain('probity ran');
    expect(stderr).toContain('same message');
  });

  it('refuses unjudged an edit beside one probity refused the way it does: exit 0, a deny on stdout', () => {
    // Given a message of two edits, the first refused as the real probity refuses, and passed on as such
    const { root, edit } = message();
    standIn(
      root,
      'probity',
      'input="$(cat)"; echo "probity ran" >&2; case "$input" in *src/a.ts*) echo \'{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no red"}}\' ;; esac; exit 0',
    );
    const first = edit('first', 'src/a.ts');
    expect(first.stdout).toContain('"permissionDecision":"deny"');

    // When the hook runs on the second
    const { status, stderr } = edit('second', 'src/b.ts');

    // Then it is refused without being judged
    expect(status).toBe(2);
    expect(stderr).not.toContain('probity ran');
    expect(stderr).toContain('same message');
  });

  it('puts back an edit sent earlier in the message than one it refused', () => {
    // Given a message of two edits: the first, to src/b.ts, let through and landed
    const { root, edit } = message();
    writeFileSync(path.join(root, 'src/b.ts'), ORIGINAL);
    expect(edit('first', 'src/b.ts').status).toBe(0);
    writeFileSync(path.join(root, 'src/b.ts'), 'export const b = 2;\n');

    // When the second, to src/a.ts, is refused
    const { status, stderr } = edit('second', 'src/a.ts');

    // Then src/b.ts is back as it was, and Claude is told which file was put back
    expect(status).toBe(2);
    expect(readFileSync(path.join(root, 'src/b.ts'), 'utf8')).toBe(ORIGINAL);
    expect(stderr).toContain('src/b.ts');
  });

  it('removes a file an edit earlier in the message created, once a later one is refused', () => {
    // Given a message of two edits: the first, creating src/c.ts, let through and landed
    const { root, edit } = message();
    expect(edit('first', 'src/c.ts').status).toBe(0);
    writeFileSync(path.join(root, 'src/c.ts'), 'export const c = 1;\n');

    // When the second, to src/a.ts, is refused
    edit('second', 'src/a.ts');

    // Then src/c.ts is gone again
    expect(existsSync(path.join(root, 'src/c.ts'))).toBe(false);
  });

  /**
   * A refused edit of src/a.ts, then later messages: `read` appends a Read of the file the refusal names,
   * and `resend` sends an Edit of it (the same unless `input` differs) in a message of its own.
   */
  const resending = () => {
    const { root, transcript } = message();
    const file = path.join(root, 'src/a.ts');
    const append = (content: object) =>
      writeFileSync(
        transcript,
        `${readFileSync(transcript, 'utf8')}${JSON.stringify({ type: 'assistant', message: content })}\n`,
      );
    const send = (id: string, newString: string) =>
      runHook(
        PROBITY,
        [],
        JSON.stringify({
          session_id: randomUUID(),
          transcript_path: transcript,
          tool_name: 'Edit',
          tool_use_id: id,
          tool_input: { file_path: file, old_string: 'a', new_string: newString },
        }),
        root,
      );
    let n = 0;
    const read = () => {
      n += 1;
      append({
        id: `msg_read_${n}`,
        content: [{ type: 'tool_use', id: `read_${n}`, name: 'Read', input: { file_path: file } }],
      });
    };
    const resend = (id: string, newString = 'b') => {
      append({ id: `msg_${id}`, content: [{ type: 'tool_use', id, name: 'Edit' }] });
      return send(id, newString);
    };
    // The first send, in the message the helper's transcript already holds, is refused.
    const refused = send('first', 'b');
    return { refused, read, resend };
  };

  it('lets one unchanged resend through when the session read the file the refusal names (the user, 7 December 2026)', () => {
    // Given an edit probity refused, and then a Read of the file
    const { refused, read, resend } = resending();
    expect(refused.status).toBe(2);
    read();

    // When the very same edit is sent again
    const { status, stderr } = resend('second_try');

    // Then it goes through, saying it was resent once on that Read, unjudged
    expect(status).toBe(0);
    expect(stderr).toContain('resent');
    expect(stderr).not.toContain('probity ran');
  });

  it('refuses the same edit sent again with no Read of the file between', () => {
    // Given an edit probity refused, and nothing read since
    const { resend } = resending();

    // When the same edit is sent again
    const { status, stderr } = resend('second_try');

    // Then probity judges it, and refuses it again
    expect(stderr).toContain('probity ran');
    expect(status).toBe(2);
  });

  it('judges an edit that is not the refused one, though the file was read', () => {
    // Given an edit probity refused, and a Read of the file
    const { read, resend } = resending();
    read();

    // When a different edit of it is sent
    const { status, stderr } = resend('second_try', 'c');

    // Then probity judges it
    expect(stderr).toContain('probity ran');
    expect(status).toBe(2);
  });

  it('lets only one resend through: the same edit refused a second time stays refused', () => {
    // Given an edit refused, read, resent and let through once
    const { read, resend } = resending();
    read();
    expect(resend('second_try').status).toBe(0);

    // When it is sent a third time, after another Read
    read();
    const { status, stderr } = resend('third_try');

    // Then probity judges it, and its refusal stands, for the user
    expect(stderr).toContain('probity ran');
    expect(status).toBe(2);
  });

  it('judges an edit of a later message as it would any other', () => {
    // Given a refused edit, then a later message with an edit of its own
    const { transcript, edit } = message();
    edit('first', 'src/a.ts');
    writeFileSync(
      transcript,
      `${readFileSync(transcript, 'utf8')}${JSON.stringify({
        type: 'assistant',
        message: { id: 'msg_2', content: [{ type: 'tool_use', id: 'third', name: 'Edit' }] },
      })}\n`,
    );

    // When the hook runs on it
    const { status, stderr } = edit('third', 'src/b.ts');

    // Then probity judges it, and lets it through
    expect(stderr).toContain('probity ran');
    expect(status).toBe(0);
  });

  it('tells Claude what it put back when probity refuses the way it does: exit 0, a deny on stdout', () => {
    // Given a message of two edits: the first, to src/b.ts, landed; the second refused as the real
    // probity refuses
    const { root, edit } = message();
    standIn(
      root,
      'probity',
      'input="$(cat)"; case "$input" in *src/a.ts*) echo \'{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no red"}}\' ;; esac; exit 0',
    );
    writeFileSync(path.join(root, 'src/b.ts'), ORIGINAL);
    edit('first', 'src/b.ts');
    writeFileSync(path.join(root, 'src/b.ts'), 'export const b = 2;\n');

    // When the second is refused
    const { stdout } = edit('second', 'src/a.ts');

    // Then the refusal Claude reads names src/b.ts as put back: stderr is not shown on exit 0
    expect(stdout).toContain('Put back');
    expect(stdout).toContain('src/b.ts');
  });

  it('puts nothing back for a refused edit whose message is not yet in the transcript', () => {
    // Given an edit to src/a.ts refused, then src/a.ts written since by an edit that landed
    const { root, edit } = message();
    edit('first', 'src/a.ts');
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');

    // When a later edit is refused before its message has reached the transcript
    edit('ghost', 'src/a.ts');

    // Then src/a.ts keeps what landed since, and no earlier message's file is restored (on #283 a
    // stale list restored a test file to its version from hours before)
    expect(readFileSync(path.join(root, 'src/a.ts'), 'utf8')).toBe('export const a = 2;\n');
  });
});

/** Runs git in `cwd`, committing as a throwaway identity. */
const git = (cwd: string, ...args: string[]) =>
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    env: ISOLATED,
    encoding: 'utf8',
  });

/** A checkout with this repo's real probity config and `src/a.ts`, committed. */
const guardedCheckout = () => {
  const root = checkout([]);
  copyFileSync(CONFIG, path.join(root, 'probity.config.ts'));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'start');
  return root;
};

/**
 * Runs a Bash command as Claude Code does under the guard: the PreToolUse hook, the command from
 * `cwd`, then the PostToolUse hook, both handed the same tool call, from a session in `projectDir`.
 */
const guarded = (command: string, cwd: string, projectDir = cwd) => {
  const input = bashCall(command, cwd);
  const env = { TMPDIR: directory('guard-store') };
  runHook(GUARD, ['pre'], input, projectDir, env);
  spawnSync('bash', ['-c', command], { cwd, env: ISOLATED });
  return runHook(GUARD, ['post'], input, projectDir, env);
};

/** Commits `file` to `root`, holding what `src/a.ts` does. */
const commitFile = (root: string, file: string) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), ORIGINAL);
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', file);
};

/** The hook input for a Bash tool call of `command` from `cwd`. */
const bashCall = (command: string, cwd: string) =>
  JSON.stringify({ tool_use_id: randomUUID(), cwd, tool_name: 'Bash', tool_input: { command } });

const read = (file: string) => readFileSync(file, 'utf8');
const srcA = (root: string) => read(path.join(root, 'src/a.ts'));

describe('bash-write-guard.sh', () => {
  it('rolls back a guarded file a Bash command wrote, and tells Claude to use Edit', () => {
    // Given a checkout whose src/a.ts probity guards
    const root = guardedCheckout();

    // When a Bash heredoc rewrites it
    const { status, stderr } = guarded(
      `python3 - <<'EOF'\nopen('src/a.ts', 'w').write('export const a = 2;\\n')\nEOF`,
      root,
    );

    // Then the file is back as it was, and Claude is told which file and why
    expect(srcA(root)).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).toContain('src/a.ts');
    expect(stderr).toContain('Edit');
  });

  it('removes a guarded file a Bash command created', () => {
    // Given a checkout with no src/new/b.ts
    const root = guardedCheckout();

    // When a Bash redirect creates it
    const { status, stderr } = guarded('mkdir -p src/new && echo "x" > src/new/b.ts', root);

    // Then it is gone again, and named
    expect(existsSync(path.join(root, 'src/new/b.ts'))).toBe(false);
    expect(status).toBe(2);
    expect(stderr).toContain('src/new/b.ts');
  });

  it.each([['src/a.ts'], ['app/(tabs)/old.tsx']])('lets Bash delete %s, a source file', (file) => {
    // Given a checkout holding a guarded source file
    const root = guardedCheckout();
    commitFile(root, file);

    // When Bash deletes it, as a route move or a refactor does
    const { status } = guarded(`git rm -q '${file}'`, root);

    // Then it stays deleted
    expect(status).toBe(0);
    expect(existsSync(path.join(root, file))).toBe(false);
  });

  it.each([
    ['a test', 'src/a.test.ts'],
    ['a screen’s test', 'app/day.test.tsx'],
    ['a lint rule', 'eslint-rules/touch-target.js'],
    ['the lint config', 'eslint.config.js'],
  ])('puts back %s that Bash deleted, and says to ask the user', (_, file) => {
    // Given a checkout holding a file that checks the others
    const root = guardedCheckout();
    commitFile(root, file);

    // When Bash deletes it
    const { status, stderr } = guarded(`git rm -q '${file}'`, root);

    // Then it is back, and Claude is told who can delete it
    expect(read(path.join(root, file))).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).toContain(`rm ${path.join(root, file)}`);
    expect(stderr).toContain('ask the user');
  });

  it('hands the user only the test to delete when one command deleted a source and a test, and says to delete the source alone', () => {
    // Given a checkout holding a guarded source file and its test
    const root = guardedCheckout();
    commitFile(root, 'src/b.ts');
    commitFile(root, 'src/b.test.ts');

    // When one Bash command deletes both (#375: the source was rolled back only because the test was)
    const { status, stderr } = guarded("git rm -q 'src/b.ts' 'src/b.test.ts'", root);

    // Then both are back, the user is asked to run an rm for the test alone, and the source is told to go alone
    expect(status).toBe(2);
    expect(stderr).toContain(`rm ${path.join(root, 'src/b.test.ts')}`);
    expect(stderr).not.toContain(`rm ${path.join(root, 'src/b.ts')}`);
    expect(stderr).toContain('alone');
  });

  it('puts a source file back when Bash moved it, rather than lose it at both ends', () => {
    // Given a checkout whose src/a.ts probity guards
    const root = guardedCheckout();

    // When Bash moves it, creating a file probity never saw
    const { status } = guarded('git mv src/a.ts src/moved.ts', root);

    // Then it is where it was
    expect(status).toBe(2);
    expect(srcA(root)).toBe(ORIGINAL);
    expect(existsSync(path.join(root, 'src/moved.ts'))).toBe(false);
  });

  it('puts back a test that Bash moved away as source', () => {
    // Given a checkout holding a test
    const root = guardedCheckout();
    commitFile(root, 'src/a.test.ts');

    // When Bash renames it to something that is not one
    guarded('git mv src/a.test.ts src/b.ts', root);

    // Then the test is back, and what it was moved to is gone
    expect(read(path.join(root, 'src/a.test.ts'))).toBe(ORIGINAL);
    expect(existsSync(path.join(root, 'src/b.ts'))).toBe(false);
  });

  it('says nothing of deleting when a file was only changed', () => {
    // Given a checkout whose src/a.ts probity guards
    const root = guardedCheckout();

    // When Bash rewrites it
    const { stderr } = guarded('echo x > src/a.ts', root);

    // Then the message is about changing it
    expect(stderr).not.toContain('ask the user');
  });

  it('lets a Bash command revert a guarded file to HEAD', () => {
    // Given src/a.ts changed since HEAD, as an Edit would leave it
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');

    // When git checkout reverts it
    const { status } = guarded('git checkout -- src/a.ts', root);

    // Then the revert stands
    expect(srcA(root)).toBe(ORIGINAL);
    expect(status).toBe(0);
  });

  it('refuses a guarded file written and put back within one command', () => {
    // Given a checkout whose src/a.ts probity guards
    const root = guardedCheckout();

    // When one command writes a mutant into it, could run the suite, and copies the original back
    const { status, stderr } = guarded(
      "cp src/a.ts kept.ts && echo 'export const a = 3;' > src/a.ts && cp kept.ts src/a.ts",
      root,
    );

    // Then the file holds what it did, and Claude is told it was written all the same
    expect(srcA(root)).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).toContain('src/a.ts');
    expect(stderr).toContain('put back');
  });

  it('lets a branch move rewrite a guarded file to what it held', () => {
    // Given a checkout on main, and a branch where src/a.ts differs
    const root = guardedCheckout();
    git(root, 'switch', '-q', '-c', 'other');
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');
    git(root, 'commit', '-qam', 'other');
    git(root, 'switch', '-q', '-');

    // When one command switches to it and back, as a switch then a pull can
    const { status } = guarded('git switch -q other && git switch -q -', root);

    // Then the move stands, written though the file was
    expect(srcA(root)).toBe(ORIGINAL);
    expect(status).toBe(0);
  });

  it('leaves alone what probity does not guard', () => {
    // Given a checkout
    const root = guardedCheckout();
    const unguarded = [
      'CONTEXT.md',
      'docs/a.md',
      'tools/a.py',
      'node_modules/a.js',
      'app/design.tsx',
    ];

    // When Bash writes files outside probity's globs, and the design page it excludes
    const { status } = guarded(
      unguarded.map((file) => `mkdir -p $(dirname ${file}) && echo x > ${file}`).join(' && '),
      root,
    );

    // Then every write stands
    for (const file of unguarded) expect(read(path.join(root, file))).toBe('x\n');
    expect(status).toBe(0);
  });

  it.each(['npx prettier --write src/a.ts', 'npx eslint --fix src/a.ts'])(
    'lets a formatter run alone reformat a guarded file: %s',
    (command) => {
      // Given a formatter that rewrites src/a.ts
      const root = guardedCheckout();
      formatter(root, command.split(' ')[1]);

      // When it runs, alone
      const { status } = guarded(command, root);

      // Then its rewrite stands
      expect(srcA(root)).toBe('formatted\n');
      expect(status).toBe(0);
    },
  );

  it('refuses a write chained onto a formatter', () => {
    // Given a formatter
    const root = guardedCheckout();
    formatter(root, 'prettier');

    // When a write rides along with it
    const { status } = guarded('npx prettier --write src/a.ts && echo x > src/a.ts', root);

    // Then both are rolled back
    expect(srcA(root)).toBe(ORIGINAL);
    expect(status).toBe(2);
  });

  it('rolls back a write into another worktree than the one the command runs in', () => {
    // Given a session in one checkout, and a worktree of it beside
    const session = guardedCheckout();
    const worktree = path.join(directory('worktrees'), 'w');
    git(session, 'worktree', 'add', '-q', worktree);

    // When Bash writes into the worktree by its absolute path
    const { status, stderr } = guarded(`echo x > ${worktree}/src/a.ts`, session);

    // Then the worktree's file is back, and named by where it is
    expect(srcA(worktree)).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).toContain(path.join(worktree, 'src/a.ts'));
  });

  it('rolls back a write into a sibling worktree named by its directory', () => {
    // Given a session in one checkout, and a worktree of it beside
    const session = guardedCheckout();
    const worktree = path.join(path.dirname(session), `${path.basename(session)}-76`);
    git(session, 'worktree', 'add', '-q', worktree);

    // When Bash cd's into it by a relative path
    const { status } = guarded(`cd ../${path.basename(worktree)} && echo x > src/a.ts`, session);

    // Then the worktree's file is back
    expect(srcA(worktree)).toBe(ORIGINAL);
    expect(status).toBe(2);
  });

  it('leaves alone a worktree the command does not name, which another session may be editing', () => {
    // Given a worktree of the session's checkout, and its path kept where the command cannot see it
    const session = guardedCheckout();
    const worktree = path.join(directory('worktrees'), 'other');
    git(session, 'worktree', 'add', '-q', worktree);
    const pointer = path.join(directory('pointer'), 'target');
    writeFileSync(pointer, worktree);

    // When its file changes during the command, as another session's Edit would
    const { status } = guarded(`echo x > "$(cat ${pointer})/src/a.ts"`, session);

    // Then the change stands
    expect(srcA(worktree)).toBe('x\n');
    expect(status).toBe(0);
  });

  it("leaves the session's checkout alone when the command runs in a worktree of it", () => {
    // Given a session in one checkout, an agent's worktree inside it, and the session's path kept
    // where the command cannot see it
    const session = guardedCheckout();
    const worktree = path.join(session, '.claude/worktrees/agent-a');
    git(session, 'worktree', 'add', '-q', worktree);
    const pointer = path.join(directory('pointer'), 'target');
    writeFileSync(pointer, session);

    // When the session's file changes while a command runs in the worktree, as the session's own
    // Edit would beside a worktree agent's `npm ci`
    const { status } = guarded(`echo x > "$(cat ${pointer})/src/a.ts"`, worktree, session);

    // Then the change stands
    expect(srcA(session)).toBe('x\n');
    expect(status).toBe(0);
  });

  it("does not take the session's checkout as named by the path of a worktree inside it", () => {
    // Given a session in one checkout, an agent's worktree inside it, and the session's path kept
    // where the command cannot see it
    const session = guardedCheckout();
    const worktree = path.join(session, '.claude/worktrees/agent-a');
    git(session, 'worktree', 'add', '-q', worktree);
    const pointer = path.join(directory('pointer'), 'target');
    writeFileSync(pointer, session);

    // When the session's file changes while a command cd's into the worktree by its absolute path
    const { status } = guarded(
      `cd ${worktree} && echo x > "$(cat ${pointer})/src/a.ts"`,
      worktree,
      session,
    );

    // Then the change stands
    expect(srcA(session)).toBe('x\n');
    expect(status).toBe(0);
  });

  it('stops, rolling nothing back, when the command left the repository bare', () => {
    // Given a checkout with a committed test, and its source edited as the session's Edit would
    const root = guardedCheckout();
    commitFile(root, 'src/a.test.ts');

    // When a command sets core.bare, as a test's `git init` once did through a hook's GIT_DIR, and
    // the source changes meanwhile
    const { status, stderr } = guarded('git config core.bare true && echo x > src/a.ts', root);

    // Then nothing is put back, and Claude is told the repository is broken, not that it wrote
    expect(srcA(root)).toBe('x\n');
    expect(read(path.join(root, 'src/a.test.ts'))).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).toContain('bare');
    expect(stderr).not.toContain('Rolled back');
  });

  it('stops, rolling nothing back, when git fails in the checkout after the command', () => {
    // Given a checkout with a committed test, and its source edited as the session's Edit would
    const root = guardedCheckout();
    commitFile(root, 'src/a.test.ts');

    // When a command corrupts the index, and the source changes meanwhile
    const { status, stderr } = guarded('echo junk > .git/index && echo x > src/a.ts', root);

    // Then nothing is put back, and Claude is told git is broken there
    expect(srcA(root)).toBe('x\n');
    expect(status).toBe(2);
    expect(stderr).toContain('git fails there');
    expect(stderr).not.toContain('Rolled back');
  });

  it('says nothing of a worktree the command removed on purpose', () => {
    // Given a checkout with a second worktree of its own
    const root = guardedCheckout();
    const worktree = path.join(directory('worktrees'), 'spare');
    git(root, 'worktree', 'add', '-q', worktree);

    // When a command removes that worktree
    const { status, stderr } = guarded(`git worktree remove ${worktree}`, root);

    // Then the command stands, and nothing says git is broken
    expect(stderr).not.toContain('Git is broken');
    expect(status).toBe(0);
  });

  it('passes over a bare repo among the worktrees, even one holding a probity config', () => {
    // Given a worktree of a bare repo, as this repo's checkouts are, with a stray config in it
    const bare = path.join(directory('bare'), 'repo');
    git(guardedCheckout(), 'clone', '-q', '--bare', '.', bare);
    copyFileSync(CONFIG, path.join(bare, 'probity.config.ts'));
    const worktree = path.join(directory('worktrees'), 'w');
    git(bare, 'worktree', 'add', '-q', worktree);

    // When Bash writes into the worktree
    const { status, stderr } = guarded('echo x > src/a.ts', worktree);

    // Then the worktree's file is rolled back, with no complaint about the bare repo
    expect(srcA(worktree)).toBe(ORIGINAL);
    expect(status).toBe(2);
    expect(stderr).not.toContain('fatal');
  });

  it('reads the very globs probity enforces from probity.config.ts', () => {
    // Given the globs this repo's probity config exports, loaded by Node itself (the config imports
    // probity's ESM package, which Jest will not import)
    const files = JSON.parse(
      spawnSync(
        'node',
        [
          '--no-warnings',
          '--input-type=module',
          '-e',
          `import c from '${CONFIG}'; console.log(JSON.stringify(c.rules[0].files))`,
        ],
        { encoding: 'utf8' },
      ).stdout,
    );

    // When the guard reads it
    const { stdout } = spawnSync(GUARD, ['globs', path.dirname(CONFIG)], {
      input: '',
      encoding: 'utf8',
    });

    // Then it reads the same globs
    expect(stdout.trim().split('\n')).toEqual(files);
  });

  it('rolls nothing back when it took no snapshot before the command', () => {
    // Given a write the PreToolUse hook never saw, as when the hook is added mid-session
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');

    // When only the PostToolUse hook runs
    const { status } = runHook(GUARD, ['post'], bashCall('true', root), root, {
      TMPDIR: directory('guard-store'),
    });

    // Then the write stands
    expect(srcA(root)).toBe('export const a = 2;\n');
    expect(status).toBe(0);
  });

  it('touches nothing in a checkout whose probity config the command removed', () => {
    // Given uncommitted work outside the guarded set
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'CONTEXT.md'), 'draft\n');
    git(root, 'add', 'CONTEXT.md');
    git(root, 'commit', '-qm', 'context');
    writeFileSync(path.join(root, 'CONTEXT.md'), 'uncommitted\n');

    // When the command removes the config the guarded set comes from
    guarded('rm probity.config.ts', root);

    // Then the uncommitted work is still there
    expect(read(path.join(root, 'CONTEXT.md'))).toBe('uncommitted\n');
  });

  it('unstages a write it rolls back', () => {
    // Given a checkout
    const root = guardedCheckout();

    // When Bash writes a guarded file and stages it
    guarded('echo x > src/a.ts && git add src/a.ts', root);

    // Then nothing of the write is left staged either
    expect(git(root, 'diff', '--cached', '--name-only').stdout).toBe('');
  });

  it('names where the rolled-back version can be recovered from', () => {
    // Given a checkout
    const root = guardedCheckout();

    // When a Bash write is rolled back
    const { stderr } = guarded('echo recoverable > src/a.ts', root);

    // Then the message names a blob holding the Bash version
    const blob = stderr.match(/git cat-file -p ([0-9a-f]{40})/)?.[1] ?? '';
    expect(git(root, 'cat-file', '-p', blob).stdout).toBe('recoverable\n');
  });

  it('still refuses a write to a file the stopped merge did not touch', () => {
    // Given a merge stopped on a conflict in src/a.ts, and src/b.ts clean
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/b.ts'), 'export const b = 1;\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'b');
    conflict(root);

    // When Bash rewrites src/b.ts while the merge is pending
    const { status } = guarded('echo x > src/b.ts', root);

    // Then that write is rolled back
    expect(read(path.join(root, 'src/b.ts'))).toBe('export const b = 1;\n');
    expect(status).toBe(2);
  });

  it('guards a file whose name git would quote', () => {
    // Given a guarded file with a non-ASCII name
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/Ståned.ts'), ORIGINAL);
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'å');

    // When Bash rewrites it
    guarded(`echo x > src/Ståned.ts`, root);

    // Then it is rolled back
    expect(read(path.join(root, 'src/Ståned.ts'))).toBe(ORIGINAL);
  });

  it('does not take a worktree for one whose name it merely begins with', () => {
    // Given a worktree whose name is a prefix of a path the command names
    const session = guardedCheckout();
    const worktree = path.join(directory('worktrees'), 'tree');
    git(session, 'worktree', 'add', '-q', worktree);

    const pointer = path.join(directory('pointer'), 'target');
    writeFileSync(pointer, worktree);

    // When its file changes, as another session's Edit would, during a command naming only tree-2
    const { status } = guarded(`echo x > "$(cat ${pointer})/src/a.ts"; ls ../tree-2`, session);

    // Then the change stands
    expect(srcA(worktree)).toBe('x\n');
    expect(status).toBe(0);
  });

  it('leaves a merge stopped on a conflict for Claude to resolve', () => {
    // Given a branch that changes src/a.ts one way and HEAD another
    const root = guardedCheckout();
    divergeOnSrcA(root);

    // When merging it stops on the conflict
    const { status } = guarded('git -c user.name=t -c user.email=t@t merge other', root);

    // Then the conflict markers stand
    expect(srcA(root)).toContain('<<<<<<<');
    expect(status).toBe(0);
  });
});

/** Commits src/a.ts one way on a branch `other` and another way on the current branch. */
const divergeOnSrcA = (root: string) => {
  git(root, 'checkout', '-qb', 'other');
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 3;\n');
  git(root, 'commit', '-qam', 'other');
  git(root, 'checkout', '-q', '-');
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');
  git(root, 'commit', '-qam', 'ours');
};

/** Leaves `root` in a merge stopped on a conflict in src/a.ts. */
const conflict = (root: string) => {
  divergeOnSrcA(root);
  git(root, 'merge', 'other');
};

/** Installs, as `node_modules/.bin/<name>`, a stand-in formatter that rewrites src/a.ts. */
const formatter = (root: string, name: string) => standIn(root, name, 'echo formatted > src/a.ts');

describe('self-match-guard.sh', () => {
  const SELF_MATCH = path.join(__dirname, 'self-match-guard.sh');
  const guard = (command: string) => runHook(SELF_MATCH, [], bashCall(command, '/tmp'), '/tmp');

  it.each([
    [
      'a wait on a pattern',
      'while pgrep -f "skrymer-bike/node_modules/@stryker" >/dev/null; do sleep 30; done',
    ],
    ['a kill by pattern', 'pkill -f "while pgrep -f"; npx stryker run'],
    ['a listing by pattern', 'pgrep -af "stryker run"'],
  ])('refuses %s, which matches the shell running it', (_, command) => {
    // Given a command whose pattern appears in its own command line

    // When it is about to run
    const { status, stderr } = guard(command);

    // Then it is refused, and told the bracket form
    expect(status).toBe(2);
    expect(stderr).toContain('[s]tryker');
  });

  it('refuses a wait until a pattern is gone, written with a negation', () => {
    // Given a wait that ends when pgrep finds nothing, its pattern in its own command line
    const command = "until ! pgrep -f 'skrymer-bike.*stryker' >/dev/null; do sleep 15; done";

    // When it is about to run
    const { status, stderr } = guard(command);

    // Then it is refused, and told the bracket form
    expect(status).toBe(2);
    expect(stderr).toContain('[s]tryker');
  });

  it.each([
    ['a bracketed pattern', 'pgrep -f "[s]kipped/node_modules/@stryker"'],
    ['a match on the process name', 'pgrep stryker; pkill node'],
    ['ps through a bracketed grep', "ps -eo pid,args | grep '[s]tryker'"],
    ['a heredoc that talks of it', "git commit -q -F - <<'EOF'\nno pgrep -f stryker any more\nEOF"],
    ['a quoted message that talks of it', 'git commit -m "refuse pkill -f node"'],
  ])('lets through %s', (_, command) => {
    // Given a command whose pattern cannot match its own command line

    // When it is about to run
    const { status } = guard(command);

    // Then it runs
    expect(status).toBe(0);
  });

  it('runs on every Bash call, through the registered gate-pipe-guard.sh', () => {
    // Given a command that waits on a pattern, and no commit in it

    // When the registered Bash guard sees it
    const { status, stderr } = runHook(
      GATE,
      [],
      bashCall('while pgrep -f "stryker run"; do sleep 30; done', '/tmp'),
      '/tmp',
    );

    // Then the self-match refusal stands
    expect(status).toBe(2);
    expect(stderr).toContain('[s]tryker');
  });
});

describe('gate-pipe-guard.sh', () => {
  const gate = (command: string) => runHook(GATE, [], bashCall(command, '/tmp'), '/tmp');

  it.each([
    [
      'a suite piped before a commit',
      "npx jest 2>&1 | tail -5\ngit add -A\ngit commit -q -F - <<'E'\nx\nE",
    ],
    ['a lint piped before a push', 'npm run lint | head -3; git push'],
    ['the push itself piped', 'git push 2>&1 | tail -2'],
    ['a typecheck filtered before a commit', 'npm run -s typecheck | grep error; git commit -m x'],
    ['an errexit that a pipe swallows', 'set -e\nnpx jest | tail -1\ngit commit -m x'],
  ])('refuses %s', (_, command) => {
    // Given a command whose gate's own status a pipe throws away

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to keep the status
    expect(status).toBe(2);
    expect(stderr).toContain('status');
  });

  it.each([
    [
      'a refactor window closed through a pipe before a commit, as on #560',
      'node .claude/hooks/refactor.mjs close 2>&1 | tail -4 && git add a && git commit -q -m x',
    ],
    [
      'a gate stamped through a pipe before a push',
      'node .claude/skills/break-it/scripts/charters.mjs gates 560 | tail -3; git push',
    ],
  ])('refuses the repo’s own gate, %s', (_, command) => {
    // Given a command whose sign-off script's status a pipe throws away
    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to keep the status
    expect(status).toBe(2);
    expect(stderr).toContain('status');
  });

  it.each([
    ['a commit that skips its hooks, as on #283', 'git commit -q --no-verify -m "WIP"'],
    ['a commit with -n', 'git add -A && git commit -qn -m x'],
    ['a push that skips its hooks', 'git push --no-verify origin x'],
  ])('refuses %s', (_, command) => {
    // Given a commit or push that would skip the repo's hooks

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told skipping them is the user's call
    expect(status).toBe(2);
    expect(stderr).toContain("the user's");
  });

  it.each([
    ['an in-place sed', "sed -i 's/a/b/' src/components/figures.ts"],
    ['an in-place perl', "perl -pi -e 's/a/b/' app/add-food.tsx"],
    ['an append to a test', 'echo x >> eslint-rules/figures.test.ts'],
    ['a heredoc redirect into source', "cat > src/b.ts <<'EOF'\nexport const b = 1;\nEOF"],
    ['a tee into source', 'echo x | tee src/c.ts'],
  ])('refuses %s into a file probity guards, which the Bash guard rolls back', (_, command) => {
    // Given a Bash command that writes a file under src/, app/ or eslint-rules/ (four rollbacks this epic)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused before it runs, told to use Edit or Write
    expect(status).toBe(2);
    expect(stderr).toContain('Edit or Write');
  });

  it.each([
    ['with a record flag', "perl -0pi -e 's/a/b/' app/add-food.tsx"],
    [
      'on a loop over source',
      'for f in src/components/RecipeMoves.tsx app/x.tsx; do perl -0pi -e \'s/a/b/\' "$f"; done',
    ],
  ])('refuses an in-place perl %s, which the Bash guard rolls back', (_, command) => {
    // Given an in-place perl on files probity guards, which refusal 9 let through on #395
    // (a digit in its flags; its target a loop's variable)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused before it runs, told to use Edit or Write
    expect(status).toBe(2);
    expect(stderr).toContain('Edit or Write');
  });

  it.each([
    [
      'a python heredoc opening source for writing',
      "python3 - <<'EOF'\np='app/add-food.tsx'\nopen(p,'w').write('x')\nEOF",
    ],
    [
      'a node script writing a lint rule',
      "node -e \"require('fs').writeFileSync('eslint-rules/x.js', 'x')\"",
    ],
    [
      'a python heredoc writing a test through pathlib',
      "python3 - <<'EOF'\nfrom pathlib import Path\nPath('src/a.test.ts').write_text('x')\nEOF",
    ],
  ])('refuses %s, a write the Bash guard rolls back (#389)', (_, command) => {
    // Given a script handed to python or node that writes a file probity guards
    // (#389: a python heredoc wrote app/ and eslint-rules/ three times, each rolled back)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused before it runs, told to use Edit or Write
    expect(status).toBe(2);
    expect(stderr).toContain('Edit or Write');
  });

  it.each([
    [
      'a python heredoc reading source and writing a scratch file',
      "python3 - <<'EOF'\ns=open('app/add-food.tsx').read()\nopen('/tmp/out.txt','w').write(s)\nEOF",
    ],
    [
      'a node script reading a lint rule',
      "node -e \"console.log(require('fs').readFileSync('eslint-rules/x.js','utf8'))\"",
    ],
  ])('lets %s through, since it writes nothing probity guards', (_, command) => {
    // Given a script handed to python or node that only reads a guarded file

    // When it is about to run
    const { status } = gate(command);

    // Then it goes ahead
    expect(status).toBe(0);
  });

  it.each([
    ['a sed on a doc', "sed -i 's/a/b/' docs/x.md"],
    ['a read with sed -n of a doc', 'sed -n 1,5p docs/x.md'],
    ['a log redirect', 'npx jest src/a.test.ts > /tmp/j.log 2>&1; echo $?'],
    ['a grep of source', 'grep -n kcal src/components/figures.ts'],
  ])('lets %s through', (_, command) => {
    // Given a Bash command that reads source or writes somewhere probity does not guard

    // When it is about to run
    const { status } = gate(command);

    // Then it goes ahead
    expect(status).toBe(0);
  });

  it.each([
    ['chained after a gate', 'npx prettier --write app/add-food.tsx && npm test'],
    ['followed by git', 'npx prettier --write src/a.ts; git status --short'],
    ['after another command', 'npm run -s lint && npx prettier --write app/design.tsx'],
  ])('refuses a Prettier write %s, which the Bash guard rolls back', (_, command) => {
    // Given Prettier writing a file in one command with another (#323, #324 and #327 each sent one)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to send it alone
    expect(status).toBe(2);
    expect(stderr).toContain('alone');
  });

  it.each([
    [
      'a gate kept in a log',
      'npx jest >j.log 2>&1; echo $?; git push >p.log 2>&1; grep Tests: p.log',
    ],
    ['a gate piped with nothing shipped', 'npx jest 2>&1 | tail -5'],
    ['a gate piped under pipefail', 'set -o pipefail; npx jest | tail -5 && git commit -m x'],
    [
      'another command piped',
      'git commit -m x; git log --oneline | head -3; gh pr create | tail -1',
    ],
    ['a message that talks of it', 'git commit -m "never npx jest | tail && commit"'],
    ['a heredoc that talks of it', "git commit -F - <<'E'\nnever npx jest | tail\nE"],
  ])('lets through %s', (_, command) => {
    // Given a command that keeps every gate's status

    // When it is about to run
    const { status } = gate(command);

    // Then it runs
    expect(status).toBe(0);
  });

  it.each([
    [
      'a mutant’s red read through grep',
      '.claude/skills/rn-dev/scripts/mutant-red.sh src/a.ts "x" "y" src/a.test.ts "t" | grep -E "control|FAIL"',
    ],
    ['a Stryker run tailed', 'npx stryker run --mutate "src/a.ts" 2>&1 | tail -30'],
    [
      'a pull request opened after a push that may have failed',
      'git push -u origin b; gh pr create --fill',
    ],
    ['an issue commented after a push, on a new line', 'git push\ngh issue comment 7 --body done'],
  ])('refuses %s', (_, command) => {
    // Given a command that reads a red through a filter, or posts over a push it did not check

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to read the whole output or check the push first
    expect(status).toBe(2);
    expect(stderr).toMatch(/whole|status/);
  });

  it.each([
    [
      'a mutant’s red kept whole',
      '.claude/skills/rn-dev/scripts/mutant-red.sh src/a.ts "x" "y" t.ts "t"',
    ],
    ['a Stryker run in a log', 'npx stryker run --mutate "src/a.ts" > s.log 2>&1; echo $?'],
    [
      'a pull request opened only on a push that passed',
      'git push -u origin b && gh pr create --fill',
    ],
  ])('lets through %s', (_, command) => {
    // Given a command that keeps a red whole, or posts only after the push passed

    // When it is about to run
    const { status } = gate(command);

    // Then it runs
    expect(status).toBe(0);
  });

  it.each([
    [
      'a commit after a suite whose status was only echoed',
      'npm test > $L 2>&1; echo test=$?; git add src && git commit -m x',
    ],
    ['a commit on a new line after a typecheck', 'npx tsc --noEmit\ngit commit -m x'],
    ['a commit after a lint', 'npm run lint; git commit -m x'],
    [
      'a commit after an eslint run kept in a log',
      'npx eslint . >l 2>&1; echo $?; git commit -m x',
    ],
  ])('refuses %s', (_, command) => {
    // Given a command that commits after a gate, whatever the gate's status (#281 committed a slice
    // with two Today tests red)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to check the gate's status before committing
    expect(status).toBe(2);
    expect(stderr).toContain('status');
    expect(stderr).toContain('&&');
  });

  it.each([
    [
      'a commit only on a suite that passed',
      'npx jest >j.log 2>&1 && git add -A && git commit -m x',
    ],
    ['a commit of a file named for a gate', 'git add jest.config.js; git commit -m x'],
    ['a gate after the commit', 'git commit -m x; npm run lint'],
  ])('lets through %s', (_, command) => {
    // Given a command that commits only after its gate passed, or runs no gate before it

    // When it is about to run
    const { status } = gate(command);

    // Then it runs
    expect(status).toBe(0);
  });

  /** Runs the guard on `command`, from a session in a guarded checkout `root`. */
  const gateIn = (root: string, command: string) =>
    runHook(GATE, [], bashCall(command, root), root);

  /** A guarded checkout on `branch`, cut from its origin/main, with `files` committed on it. */
  const branchWith = (branch: string, files: string[]) => {
    const root = guardedCheckout();
    git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    git(root, 'checkout', '-qb', branch);
    for (const file of files) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), 'x\n');
    }
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'lessons');
    return root;
  };

  it('refuses a post-mortem pull request that leaves out the ledger, as #313 did', () => {
    // Given a post-mortem branch whose lessons touch a skill but not LEDGER.md
    const root = branchWith('post-mortem-9', ['.claude/skills/rn-dev/SKILL.md']);

    // When its pull request is about to be opened
    const { status, stderr } = gateIn(root, 'gh pr create --title x --body-file b.md');

    // Then it is refused, naming the ledger
    expect(status).toBe(2);
    expect(stderr).toContain('LEDGER.md');
  });

  it('refuses a post-mortem pull request that leaves out the ledger, opened from another checkout', () => {
    // Given a post-mortem branch without LEDGER.md in a worktree, and a session in a checkout on main
    const session = guardedCheckout();
    const root = branchWith('post-mortem-9', ['.claude/skills/rn-dev/SKILL.md']);

    // When its pull request is about to be opened after a cd into the worktree
    const { status, stderr } = gateIn(
      session,
      `cd ${root} && gh pr create --title x --body-file b.md`,
    );

    // Then it is refused, naming the ledger
    expect(status).toBe(2);
    expect(stderr).toContain('LEDGER.md');
  });

  it.each([
    [
      'a post-mortem that writes its rows',
      'post-mortem-9',
      ['.claude/skills/post-mortem/LEDGER.md'],
    ],
    ['a feature branch', 'epic5-1-x', ['src/b.ts']],
  ])('lets through the pull request of %s', (_, branch, files) => {
    // Given a post-mortem branch with its ledger rows, or a branch that is no post-mortem
    const root = branchWith(branch, files);

    // When its pull request is about to be opened
    const { status } = gateIn(root, 'gh pr create --title x --body-file b.md');

    // Then it goes ahead
    expect(status).toBe(0);
  });

  /** A post-mortem branch whose ledger gains `row`, with `files` changed on it too. */
  const branchWithRow = (row: string, files: string[] = []) => {
    const root = branchWith('post-mortem-9', files);
    const ledger = '.claude/skills/post-mortem/LEDGER.md';
    mkdirSync(path.dirname(path.join(root, ledger)), { recursive: true });
    writeFileSync(path.join(root, ledger), `${row}\n`);
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'row');
    return root;
  };

  it.each([
    [
      'broken again, deferred',
      '| 2026-12-06 | #9 | A lesson | Broken again (#326) | Not applied: next time | none |',
    ],
    [
      'a second sighting, a sentence only',
      '| 2026-12-06 | #9 | A lesson | Second sighting after #302 | A sentence in rn-dev | `SKILL.md` |',
    ],
  ])('refuses a post-mortem row that records %s, with no test, hook or script', (_, row) => {
    // Given a post-mortem whose ledger row says the lesson came up again but names no mechanism
    const root = branchWithRow(row);

    // When its pull request is about to be opened
    const { status, stderr } = gateIn(root, 'gh pr create --title x --body-file b.md');

    // Then it is refused: a lesson seen again goes to a test, script or hook now, or to the user
    expect(status).toBe(2);
    expect(stderr).toContain('came up again');
  });

  it.each([
    [
      'a script the branch does not change',
      '| 2026-12-07 | #9 | A lesson | Came up again | A `mutant-red.sh` option, none yet | none |',
    ],
    [
      'the user without their answer',
      '| 2026-12-07 | #9 | A lesson | Broken again | Put to the user: it loosens a gate | none yet |',
    ],
  ])('refuses a recurring row that names %s, as epic 5’s open rows did', (_, row) => {
    // Given a post-mortem whose recurring row mentions a mechanism its branch leaves alone, or an ask with no answer
    const root = branchWithRow(row);

    // When its pull request is about to be opened
    const { status, stderr } = gateIn(root, 'gh pr create --title x --body-file b.md');

    // Then it is refused: a mention is not a mechanism, and an ask is not answered until the user answers it
    expect(status).toBe(2);
    expect(stderr).toContain('came up again');
  });

  it.each([
    [
      'a test the branch changes',
      '| 2026-12-06 | #9 | A lesson | Broken again (#326) | A red first | `tests/x.test.ts` |',
      ['tests/x.test.ts'],
    ],
    [
      'a hook the branch changes',
      '| 2026-12-06 | #9 | A lesson | Second sighting | A refusal | `.claude/hooks/gate-pipe-guard.sh` |',
      ['.claude/hooks/gate-pipe-guard.sh'],
    ],
    [
      'the user, and their answer',
      '| 2026-12-06 | #9 | A lesson | Broken again | Put to the user, who said no: it loosens a gate | none |',
      [],
    ],
    [
      'no recurrence',
      '| 2026-12-06 | #9 | A lesson | It cost a run | A sentence | `SKILL.md` |',
      [],
    ],
  ])('lets through a post-mortem row that names %s', (_, row, files) => {
    // Given a post-mortem ledger row whose mechanism the branch changes, that carries the user's answer, or records no recurrence
    const root = branchWithRow(row, files);

    // When its pull request is about to be opened
    const { status } = gateIn(root, 'gh pr create --title x --body-file b.md');

    // Then it goes ahead
    expect(status).toBe(0);
  });

  /** A guarded checkout with `file` written since its commit. */
  const changedCheckout = (file: string) => {
    const root = guardedCheckout();
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), 'export const a = 2;\n');
    return root;
  };

  it.each([
    ['a filtered run', 'src/a.ts', 'npx jest src/storage 2>&1 | grep -E "^Tests:|●" | head -4'],
    ['a tailed npm test', 'src/a.ts', 'npm test -- src/storage 2>&1 | tail -20'],
    ['a new test file under app/', 'app/x.test.tsx', 'cd /tmp && npx jest app | head -5'],
    ['a changed lint rule', 'eslint-rules/x.ts', 'CI=1 jest eslint-rules |& grep -c ok'],
  ])(
    'refuses %s piped through a filter while a file probity judges differs from HEAD',
    (_, file, command) => {
      // Given a checkout in which a file under probity's globs has changed
      const root = changedCheckout(file);

      // When a test run whose output is filtered is about to run
      const { status, stderr } = gateIn(root, command);

      // Then it is refused, and told to keep the run whole in a file
      expect(status).toBe(2);
      expect(stderr).toContain('probity');
      expect(stderr).toContain('npx jest >"$log" 2>&1; echo $?');
    },
  );

  it.each([
    ['a run kept in a file', 'src/a.ts', 'log=$(mktemp); npx jest src >"$log" 2>&1; echo $?'],
    ['a run read whole', 'src/a.ts', 'npx jest src 2>&1'],
    ['a pipe of something else', 'src/a.ts', 'git log --oneline | head -3; npx tsc | head -5'],
    ['a search that names jest', 'src/a.ts', 'grep -rn jest src | head -3'],
    ['a pipe while only docs changed', 'docs/x.md', 'npx jest 2>&1 | tail -5'],
    ['a pipe while only the design page changed', 'app/design.tsx', 'npx jest | tail -5'],
    ['a message that talks of it', 'src/a.ts', 'echo "never npx jest | tail -5"'],
  ])('lets through %s', (_, file, command) => {
    // Given a checkout in which a file has changed
    const root = changedCheckout(file);

    // When a command that leaves probity a test run whole is about to run
    const { status } = gateIn(root, command);

    // Then it runs
    expect(status).toBe(0);
  });

  it('lets a filtered run through when the tree is clean', () => {
    // Given a checkout in which nothing has changed since its commit
    const root = guardedCheckout();

    // When a filtered test run is about to run
    const { status } = gateIn(root, 'npx jest src/storage 2>&1 | grep -E "^Tests:|●" | head -4');

    // Then it runs
    expect(status).toBe(0);
  });
  it('refuses a filtered run in a changed worktree the command cds into, from a clean checkout', () => {
    // Given a clean checkout the session runs from, and a worktree with a file probity judges changed,
    // as epic 6's bug bash ran from the main checkout into its worktree
    const session = guardedCheckout();
    const worktree = changedCheckout('src/a.ts');

    // When a filtered test run is about to run in the worktree
    const { status, stderr } = gateIn(
      session,
      `cd ${worktree} && npx jest src 2>&1 | grep -E "Tests:" | head`,
    );

    // Then it is refused, as it would be from the worktree itself
    expect(status).toBe(2);
    expect(stderr).toContain('probity');
  });

  it.each([
    ['a cat of source', 'cat src/storage/RecipeStore.ts'],
    ['a sed print of a test', 'sed -n 1,66p app/frequent.test.tsx'],
    ['a head of a lint rule after a cd', 'cd /x && head -40 eslint-rules/a.ts'],
  ])('refuses %s, which leaves the file unread for Edit', (_, command) => {
    // Given a read through Bash of a file the session will edit (14 failed Edits in epic 6's bug bash)

    // When it is about to run
    const { status, stderr } = gate(command);

    // Then it is refused, and told to use Read
    expect(status).toBe(2);
    expect(stderr).toContain('Read');
  });

  it.each([
    ['a tail of a log', 'tail -5 /tmp/x/metro.log'],
    ['a search of source', 'grep -n x src/a.ts'],
    ['a sed over a pipe', 'git diff | sed -n 1,5p'],
  ])('lets through %s, which reads no file the session edits', (_, command) => {
    // Given a Bash read that is not of a source, test or flow file

    // When it is about to run
    const { status } = gate(command);

    // Then it runs
    expect(status).toBe(0);
  });

  it('refuses npm ci while this checkout’s Metro is up, which empties node_modules under it', () => {
    // Given a checkout whose Metro is running, as on #487 when npm ci under it killed a 37-minute suite
    const root = guardedCheckout();
    const bin = directory('bin');
    writeFileSync(
      path.join(bin, 'ps'),
      `#!/usr/bin/env bash\necho '  PID ARGS'\necho ' 4242 node ${root}/node_modules/.bin/expo start --dev-client --port 8082'\n`,
    );
    chmodSync(path.join(bin, 'ps'), 0o755);

    // When npm ci is about to run there
    const { status, stderr } = runHook(GATE, [], bashCall('npm ci', root), root, {
      PATH: `${bin}:${process.env.PATH}`,
    });

    // Then it is refused, and the Metro named by its pid
    expect(status).toBe(2);
    expect(stderr).toContain('4242');
  });
});

const REFACTOR = path.join(__dirname, 'refactor.mjs');

/** A guarded checkout whose Jest, tsc and ESLint pass, and whose probity refuses every write, saying it ran. */
const windowCheckout = () => {
  const root = guardedCheckout();
  for (const tool of ['jest', 'tsc', 'eslint']) standIn(root, tool, 'exit 0');
  standIn(root, 'probity', 'echo "probity ran in $PWD" >&2\nexit 2');
  return root;
};

/** Runs `refactor.mjs` with `args` in `root`, the clock reading `now` when given. */
const refactorWindow = (root: string, args: string[], now?: number) =>
  spawnSync('node', [REFACTOR, ...args], {
    cwd: root,
    env: { ...ISOLATED, ...(now === undefined ? {} : { REFACTOR_NOW: String(now) }) },
    encoding: 'utf8',
  });

/** Runs probity.sh on an Edit of `file` in `root`, from a session in `projectDir`. */
const editIn = (root: string, file: string, env: Record<string, string> = {}, projectDir = root) =>
  runHook(
    PROBITY,
    [],
    JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: path.join(root, file) } }),
    projectDir,
    env,
  );

describe('probity.sh in a refactor window', () => {
  it('lets a production write through unjudged while the window is open', () => {
    // Given an open window in a checkout whose probity refuses everything
    const root = windowCheckout();
    refactorWindow(root, ['open', 'src/a.test.ts']);

    // When src/a.ts is edited
    const { status, stderr } = editIn(root, 'src/a.ts');

    // Then the write goes through without probity, and says the window let it
    expect(status).toBe(0);
    expect(stderr).not.toContain('probity ran');
    expect(stderr).toContain('refactor window');
  });

  it('judges again once the window is closed', () => {
    // Given a window opened and closed
    const root = windowCheckout();
    refactorWindow(root, ['open', 'src/a.test.ts']);
    refactorWindow(root, ['close']);

    // When src/a.ts is edited
    const { status, stderr } = editIn(root, 'src/a.ts');

    // Then probity judges it
    expect(stderr).toContain('probity ran');
    expect(status).toBe(2);
  });

  it.each([
    [30 * 60 - 1, false],
    [30 * 60, true],
  ])('judges, %i seconds after the window opened: %s', (elapsed, judged) => {
    // Given a window opened at a known time
    const root = windowCheckout();
    refactorWindow(root, ['open', 'src/a.test.ts'], 1_000_000);

    // When src/a.ts is edited that many seconds later
    const { stderr } = editIn(root, 'src/a.ts', { REFACTOR_NOW: String(1_000_000 + elapsed) });

    // Then probity judges it only once 30 minutes have passed
    expect(stderr.includes('probity ran')).toBe(judged);
  });

  it.each([['src/a.test.ts'], ['src/new/b.test.tsx']])(
    'judges a write to the test %s even while the window is open',
    (file) => {
      // Given an open window
      const root = windowCheckout();
      refactorWindow(root, ['open', 'src/a.test.ts']);

      // When a test is written
      const { status, stderr } = editIn(root, file);

      // Then probity judges it
      expect(stderr).toContain('probity ran');
      expect(status).toBe(2);
    },
  );

  it('opens no window in another checkout than the one it was opened in', () => {
    // Given a window open in one checkout, and a session in it
    const opened = windowCheckout();
    const other = windowCheckout();
    refactorWindow(opened, ['open', 'src/a.test.ts']);

    // When a file in the other checkout is edited from that session
    const { status, stderr } = editIn(other, 'src/a.ts', {}, opened);

    // Then the other checkout's probity judges it
    expect(stderr).toContain(`probity ran in ${other}`);
    expect(status).toBe(2);
  });

  it('lets a refactor of a test the window names through unjudged, in a window opened on its tests', () => {
    // Given a window opened to refactor src/a.test.ts, in a checkout whose probity refuses everything
    // (#468: a refactor of committed tests, held by a check; the user's word, 9 December 2026)
    const root = windowCheckout();
    writeFileSync(path.join(root, 'src/a.test.ts'), ORIGINAL);
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'test');
    refactorWindow(root, ['open', '--tests', 'src/a.test.ts']);

    // When src/a.test.ts is written with a helper added and nothing else changed
    const { status, stderr } = runHook(
      PROBITY,
      [],
      JSON.stringify({
        tool_name: 'Write',
        tool_input: {
          file_path: path.join(root, 'src/a.test.ts'),
          content: `const helper = () => 1;\n${ORIGINAL}`,
        },
      }),
      root,
    );

    // Then the write goes through without probity, and says the window let it
    expect(stderr).not.toContain('probity ran');
    expect(status).toBe(0);
    expect(stderr).toContain('refactor window');
  });

  it('judges a write to a test the window names that drops an assertion, though the window was opened on its tests', () => {
    // Given a window opened to refactor src/a.test.ts, which holds two committed tests
    const root = windowCheckout();
    const committed = readFileSync(path.join(__dirname, 'fixtures/foods-tests.txt'), 'utf8');
    writeFileSync(path.join(root, 'src/a.test.ts'), committed);
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'test');
    refactorWindow(root, ['open', '--tests', 'src/a.test.ts']);

    // When src/a.test.ts is written with the check of Skyr dropped
    const { status, stderr } = runHook(
      PROBITY,
      [],
      JSON.stringify({
        tool_name: 'Write',
        tool_input: {
          file_path: path.join(root, 'src/a.test.ts'),
          content: committed.replace(
            "    expect(screen.getByText('Skyr')).toBeOnTheScreen();\n",
            '',
          ),
        },
      }),
      root,
    );

    // Then probity judges it, and the reason it is no refactor is said
    expect(stderr).toContain('an assertion is gone');
    expect(stderr).toContain('probity ran');
    expect(status).toBe(2);
  });
});

describe('bash-write-guard.sh and the refactor window', () => {
  /** What src/a.ts holds when the window opens: an Edit since HEAD, so a restore is not a revert. */
  const AT_OPEN = 'export const a = 0 + 1;\n';

  /**
   * A checkout whose window closed red through the guard: src/a.ts edited before it opened and again
   * in it, src/c.ts created in it.
   */
  const closedRed = () => {
    const root = windowCheckout();
    writeFileSync(path.join(root, 'src/a.ts'), AT_OPEN);
    refactorWindow(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2 - 1;\n');
    writeFileSync(path.join(root, 'src/c.ts'), ORIGINAL);
    standIn(root, 'jest', 'exit 1');
    return { root, closed: guarded(`node ${REFACTOR} close`, root) };
  };

  it('lets a red close roll the source back to the window’s start, though that is not HEAD', () => {
    // Given an open window over an uncommitted edit, a file changed and one created in it, and tests that now fail

    // When the window is closed through Bash, under the guard
    const { root, closed } = closedRed();

    // Then the rollback stands: the guard put nothing back
    expect(closed.stderr).not.toContain('Rolled back');
    expect(closed.status).toBe(0);
    expect(srcA(root)).toBe(AT_OPEN);
    expect(existsSync(path.join(root, 'src/c.ts'))).toBe(false);
  });

  it('still rolls back a Bash write after a window’s rollback', () => {
    // Given a window that closed red through the guard
    const { root } = closedRed();

    // When a later Bash command writes src/a.ts
    const { status } = guarded('echo "export const a = 2;" > src/a.ts', root);

    // Then the guard rolls it back
    expect(status).toBe(2);
    expect(srcA(root)).toBe(AT_OPEN);
  });
});

const STALE = path.join(__dirname, 'stale-checkout.sh');

/** A clone of a fresh origin with one commit, so the clone's HEAD is origin/main. */
const cloneOfOrigin = () => {
  const origin = directory('origin');
  git(origin, 'init', '-q', '-b', 'main');
  commitFile(origin, '.claude/hooks/a.sh');
  const clone = path.join(directory('main-checkout'), 'clone');
  git(path.dirname(clone), 'clone', '-q', origin, clone);
  return { origin, clone };
};

describe('stale-checkout.sh', () => {
  it('warns a starting session when origin/main has hooks the main checkout lacks', () => {
    // Given a main checkout one commit behind an origin/main that changed .claude
    const { origin, clone } = cloneOfOrigin();
    commitFile(origin, '.claude/hooks/b.sh');

    // When a session starts in it
    const { status, stdout } = runHook(STALE, [], '{"source":"startup"}', clone);

    // Then it is told, with how far behind and how to bring it up to date
    expect(status).toBe(0);
    expect(stdout).toContain('1 commit behind origin/main');
    expect(stdout).toContain('git merge --ff-only origin/main');
  });

  it('says nothing to a session whose main checkout is at origin/main', () => {
    // Given a main checkout at origin/main
    const { clone } = cloneOfOrigin();

    // When a session starts in it
    const { status, stdout } = runHook(STALE, [], '{"source":"startup"}', clone);

    // Then nothing is added to the session's context
    expect(status).toBe(0);
    expect(stdout).toBe('');
  });
});

describe('gate-pipe-guard.sh and worktrees', () => {
  it('refuses a new worktree while a clean one stands on a branch merged into origin/main', () => {
    // Given a main checkout with a slice's worktree whose branch origin/main already holds, left clean
    const { clone } = cloneOfOrigin();
    const merged = path.join(path.dirname(clone), 'slice');
    git(clone, 'worktree', 'add', '-q', '-b', 'slice', merged, 'origin/main');

    // When the next slice's worktree is about to be made
    const command = `git worktree add -b next ${path.join(path.dirname(clone), 'next')} origin/main`;
    const { status, stderr } = runHook(GATE, [], bashCall(command, clone), clone);

    // Then it is refused, naming the merged worktree to remove first
    expect(status).toBe(2);
    expect(stderr).toContain(merged);
  });

  it('refuses it by a relative path too, whatever else the command names', () => {
    // Given the same merged, clean worktree beside the main checkout
    const { clone } = cloneOfOrigin();
    git(clone, 'worktree', 'add', '-q', '-b', 'slice', '../slice', 'origin/main');

    // When the next worktree is about to be made beside it, named as a session names it
    const { status } = runHook(
      GATE,
      [],
      bashCall('git worktree add -b next ../next origin/main', clone),
      clone,
    );

    // Then it is refused (the guard once let through every command it did not take for a gate)
    expect(status).toBe(2);
  });

  it('lets a new worktree through beside one whose branch holds work origin/main lacks', () => {
    // Given a worktree whose branch has a commit of its own, not yet merged
    const { clone } = cloneOfOrigin();
    git(clone, 'worktree', 'add', '-q', '-b', 'slice', '../slice', 'origin/main');
    commitFile(path.join(path.dirname(clone), 'slice'), 'src/b.ts');

    // When the next worktree is about to be made
    const { status } = runHook(
      GATE,
      [],
      bashCall('git worktree add -b next ../next origin/main', clone),
      clone,
    );

    // Then it is let through: that worktree's work is not in origin/main yet
    expect(status).toBe(0);
  });
});

describe('gate-pipe-guard.sh and a commit of code by hand', () => {
  it('refuses a hand commit while code differs from HEAD, naming commit-green.sh', () => {
    // Given a checkout whose source has changed, as on #561, where a green went in with tsc red
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');

    // When it is about to be committed by hand
    const { status, stderr } = runHook(
      GATE,
      [],
      bashCall('git add -A && git commit -q -m x', root),
      root,
    );

    // Then it is refused, and told to commit through commit-green.sh
    expect(status).toBe(2);
    expect(stderr).toContain('commit-green.sh');
  });

  it('lets a hand commit through while only prose differs from HEAD', () => {
    // Given a checkout whose code is as committed and whose README has changed
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'README.md'), '# x\n');

    // When it is about to be committed by hand
    const { status } = runHook(GATE, [], bashCall('git add -A && git commit -q -m x', root), root);

    // Then it is let through: no test covers prose
    expect(status).toBe(0);
  });

  it('lets through the commit that concludes a merge', () => {
    // Given a checkout in the middle of a merge, its resolved source changed
    const root = guardedCheckout();
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');
    const head = git(root, 'rev-parse', 'HEAD').stdout.trim();
    writeFileSync(path.join(root, '.git', 'MERGE_HEAD'), `${head}\n`);

    // When the merge is committed
    const { status } = runHook(
      GATE,
      [],
      bashCall('git add -A && git commit -q --no-edit', root),
      root,
    );

    // Then it is let through: the merge's code passed its own pull request's gates
    expect(status).toBe(0);
  });
});

describe('commit-green.sh', () => {
  const COMMIT_GREEN = path.join(__dirname, 'commit-green.sh');

  /**
   * A checkout with `src/a.ts` committed and a change to it staged, a Jest stand-in exiting
   * `jestStatus` and a tsc stand-in exiting `tscStatus`.
   */
  const staged = (jestStatus: number, tscStatus = 0) => {
    const root = checkout([]);
    git(root, 'config', 'user.name', 't');
    git(root, 'config', 'user.email', 't@t');
    git(root, 'add', 'src/a.ts');
    git(root, 'commit', '-qm', 'start');
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');
    git(root, 'add', 'src/a.ts');
    standIn(
      root,
      'jest',
      `echo "jest ran with $*" >&2\necho "Tests:       1 passed, 1 total" >&2\nexit ${jestStatus}`,
    );
    standIn(
      root,
      'tsc',
      `[ ${tscStatus} -eq 0 ] || echo "src/a.test.ts(1,1): error TS2345"\nexit ${tscStatus}`,
    );
    return root;
  };

  it('commits what is staged when the tests pass, printing their summary and status', () => {
    // Given a staged change, and a Jest that passes (on #556 seventeen turns went to refused
    // gate-and-commit commands, piped runs and reads through Bash)
    const root = staged(0);

    // When the change is committed through it, naming its test
    const { status, stdout } = spawnSync(COMMIT_GREEN, ['A green', 'src/a.test.ts'], {
      cwd: root,
      env: ISOLATED,
      encoding: 'utf8',
    });

    // Then Jest's summary and its status are printed, and the commit is made with the message
    expect(status).toBe(0);
    expect(stdout).toContain('Tests:       1 passed, 1 total');
    expect(stdout).toContain('jest=0');
    expect(git(root, 'log', '-1', '--format=%s').stdout.trim()).toBe('A green');
  });

  it('commits nothing when the tests fail, printing their status', () => {
    // Given a staged change, and a Jest that fails
    const root = staged(1);

    // When the change is committed through it
    const { status, stdout } = spawnSync(COMMIT_GREEN, ['A red', 'src/a.test.ts'], {
      cwd: root,
      env: ISOLATED,
      encoding: 'utf8',
    });

    // Then it fails, printing Jest's status, and the change is still staged and uncommitted
    expect(status).toBe(1);
    expect(stdout).toContain('jest=1');
    expect(git(root, 'log', '-1', '--format=%s').stdout.trim()).toBe('start');
    expect(git(root, 'diff', '--cached', '--name-only').stdout.trim()).toBe('src/a.ts');
  });

  it('commits nothing when the types fail, though the tests pass, printing the type error', () => {
    // Given a staged change, a Jest that passes, and a tsc that fails (jest-expo compiles with
    // babel, so on #557 a test's type error rode four commits through Jest alone)
    const root = staged(0, 2);

    // When the change is committed through it
    const { status, stdout } = spawnSync(COMMIT_GREEN, ['A type error', 'src/a.test.ts'], {
      cwd: root,
      env: ISOLATED,
      encoding: 'utf8',
    });

    // Then it fails, printing the type error and tsc's status, and the change is still staged
    expect(status).toBe(1);
    expect(stdout).toContain('src/a.test.ts(1,1): error TS2345');
    expect(stdout).toContain('tsc=2');
    expect(git(root, 'log', '-1', '--format=%s').stdout.trim()).toBe('start');
    expect(git(root, 'diff', '--cached', '--name-only').stdout.trim()).toBe('src/a.ts');
  });
});
