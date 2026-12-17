import { campaignToday } from "@/lib/campaign";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";
import { lessonsForMeeting } from "@/modules/ebd/lessons";
import { listMyAttendances, nextMeeting } from "@/modules/ebd/service";

export const GET = route(async () => {
  const user = await requireApiUser();
  const [attendances, meeting, checkin] = await Promise.all([listMyAttendances(user.id), nextMeeting(campaignToday()), ebdCheckinStatus()]);
  return json({
    meeting,
    done: !!meeting && attendances.some((a) => a.date === meeting.date),
    checkin: { enabled: checkin.enabled, message: checkin.message },
    lessons: meeting ? await lessonsForMeeting(meeting.id) : [],
    attendances,
  });
});
