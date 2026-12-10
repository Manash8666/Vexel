export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const { patchHtmlResponseStamp, startVexelPublishedAtRefresh } = await import('./lib/stamp-html-response');
  patchHtmlResponseStamp();
  await startVexelPublishedAtRefresh();
}
