describe('the suite’s environment', () => {
  it('carries none of git’s own variables, which a git hook sets and git obeys over the directory', () => {
    // Given the suite as a hook runs it (GIT_DIR set by git for the pre-push hook)

    // When a test looks at its environment
    const gits = Object.keys(process.env).filter((name) => name.startsWith('GIT_'));

    // Then there are none: a throwaway repo's `git init` in a test would act on the real one (#242)
    expect(gits).toEqual([]);
  });
});
