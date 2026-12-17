import { View } from "react-native";
import { Icon } from "@/components/Icon";
import { ApiScreen } from "@/components/Screen";
import { Actions, AttendanceHistory, Badge, Btn, Empty, Label, PageHead, Panel, Row, SLOT_TIME, Stack, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";
import { colors } from "@/lib/theme";
import type { Ebd } from "@/lib/types";

const Info = ({ icon, children }: { icon: "pin" | "clock"; children: string }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name={icon} color="#eee5dc" /><T color="#eee5dc">{children}</T></View>;

export default function EbdHome() {
  return (
    <ApiScreen source={useApi<Ebd>("/api/ebd")}>
      {({ meeting, done, checkin, lessons, attendances }) => (
        <>
          <PageHead title="Escola Bíblica Dominical" detail="Estude com a igreja as leituras da semana." back={null} />
          <Panel dark>
            <Label color={colors.label}>{meeting ? `Domingo · ${longDate(meeting.date)}` : "Aos domingos"}</Label>
            <T h size={24} color={colors.cream} style={{ marginVertical: 19 }}>{meeting?.title ?? "Estudo da semana"}</T>
            <Info icon="pin">Lagoinha Alphaville</Info>
            <Info icon="clock">9h–9h50 · 17h–17h50</Info>
            <Actions>{done || checkin.enabled ? <Btn icon="check" href={done ? "/ebd/confirmado" : "/ebd/checkin"}>{done ? "Ver confirmação" : "Fazer check-in"}</Btn> : <T color="#eee5dc">{checkin.message}</T>}</Actions>
          </Panel>
          <Panel style={{ marginTop: 19 }}>
            <T h size={21} style={{ marginBottom: 11 }}>Aula da semana</T>
            {lessons.length ? <Stack>{lessons.map((l) => (
              <Row key={l.id} icon={l.published ? "book" : "clock"} title={l.title} href={l.published ? `/ebd/aula/${l.id}` : undefined} right={l.published ? <Badge>Ver aula</Badge> : null}
                detail={[SLOT_TIME[l.slot], l.teacher, l.published ? l.baseText : "Material em preparação"].filter(Boolean).join(" · ")} />
            ))}</Stack> : <Empty>O material da próxima aula aparece aqui quando o professor publicar.</Empty>}
            <Actions><Btn kind="secondary" icon="book" href="/ebd/aulas">Aulas anteriores</Btn><Btn kind="secondary" icon="save" href="/ebd/caderno">Meu caderno</Btn></Actions>
          </Panel>
          <Panel style={{ marginTop: 19 }}>
            <T h size={21} style={{ marginBottom: 11 }}>Minhas presenças</T>
            <AttendanceHistory rows={attendances.slice(0, 3)} />
            <Actions><Btn kind="secondary" icon="cal" href="/ebd/historico">Ver histórico</Btn></Actions>
          </Panel>
        </>
      )}
    </ApiScreen>
  );
}
