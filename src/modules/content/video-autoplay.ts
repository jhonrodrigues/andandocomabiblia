type PlayableVideo = { muted: boolean; play: () => Promise<void> };
type PlaybackResult = "playing" | "muted" | "blocked" | "error" | "cancelled";

/** Tenta iniciar com áudio; se o navegador impedir, tenta novamente sem som. */
export async function startDailyVideo(video: PlayableVideo, shouldContinue = () => true): Promise<PlaybackResult> {
  try {
    await video.play();
    return "playing";
  } catch (error) {
    if (!shouldContinue()) return "cancelled";
    if (!(error instanceof Error) || error.name !== "NotAllowedError") return "error";
    video.muted = true;
    try {
      await video.play();
      return "muted";
    } catch (retryError) {
      return retryError instanceof Error && retryError.name === "NotAllowedError" ? "blocked" : "error";
    }
  }
}
