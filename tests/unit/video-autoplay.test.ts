import { describe, expect, it, vi } from "vitest";
import { startDailyVideo } from "@/modules/content/video-autoplay";

describe("reprodução automática do vídeo diário", () => {
  it("começa com áudio quando permitido", async () => {
    const video = { muted: false, play: vi.fn().mockResolvedValue(undefined) };
    expect(await startDailyVideo(video)).toBe("playing");
    expect(video.muted).toBe(false);
  });

  it("tenta sem áudio se o navegador bloquear o som", async () => {
    const video = { muted: false, play: vi.fn().mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError")).mockResolvedValueOnce(undefined) };
    expect(await startDailyVideo(video)).toBe("muted");
    expect(video.muted).toBe(true);
    expect(video.play).toHaveBeenCalledTimes(2);
  });

  it("oferece alternativa manual se até o início sem som for bloqueado", async () => {
    const video = { muted: false, play: vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")) };
    expect(await startDailyVideo(video)).toBe("blocked");
  });

  it("distingue falha de mídia de bloqueio de reprodução", async () => {
    const video = { muted: false, play: vi.fn().mockRejectedValue(new DOMException("invalid", "NotSupportedError")) };
    expect(await startDailyVideo(video)).toBe("error");
    expect(video.play).toHaveBeenCalledTimes(1);
  });

  it("não tenta iniciar sem som se a pessoa saiu da etapa", async () => {
    const video = { muted: false, play: vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")) };
    expect(await startDailyVideo(video, () => false)).toBe("cancelled");
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(video.muted).toBe(false);
  });
});
