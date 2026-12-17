import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { brasiliaTime, longDate } from "@/lib/dates";
import { colors, fonts, type Weight } from "@/lib/theme";
import { Icon, type IconName } from "./Icon";

export const go = (href: string) => router.push(href);

/** Texto na fonte da marca. `h` usa o espaçamento apertado dos títulos do site. */
export function T({ size = 16, weight = "400", color = colors.navy, h, style, ...props }: TextProps & { size?: number; weight?: Weight; color?: string; h?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text {...props} accessibilityRole={props.accessibilityRole ?? (h ? "header" : undefined)} style={[{ fontFamily: fonts[h ? "700" : weight], fontSize: size, lineHeight: size * (h ? 1.12 : 1.45), letterSpacing: h ? size * -0.035 : 0, color }, style]} />;
}

export const Subtle = ({ style, ...props }: TextProps) => <T size={14} color={colors.slate} {...props} style={style} />;
export const Label = ({ children, color = colors.navy }: { children: ReactNode; color?: string }) => <T size={12} weight="700" color={color} style={{ letterSpacing: 1.08, textTransform: "uppercase" }}>{children}</T>;

// Mesmo brilho de "--glass-shine" do site. Sem desfoque nos botões: só o fundo translúcido.
const SHINE = "inset 0 1px 0 #ffffffcc, inset 0 -1px 0 #11253214, 0 6px 20px -10px #11253240";
const glass = { backgroundColor: "#fffdfbb3", borderColor: "#ffffffb3", boxShadow: SHINE } as const;

type Kind = "primary" | "secondary" | "inverse";
const KINDS = { primary: { bg: "#e0680ee6", fg: colors.onOrange }, secondary: { bg: "", fg: colors.navy }, inverse: { bg: "#112532e6", fg: colors.cream } } as const;

export function Btn({ children, icon, iconRight, kind = "primary", onPress, href, disabled, small, selected, label }: { children: string; icon?: IconName; iconRight?: IconName; kind?: Kind; onPress?: () => void; href?: string; disabled?: boolean; small?: boolean; selected?: boolean; label?: string }) {
  const k = KINDS[kind];
  return (
    <Pressable accessibilityRole={href ? "link" : "button"} accessibilityLabel={label} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress ?? (() => go(href!))}
      style={({ pressed }) => [s.btn, small && { minHeight: 40, paddingHorizontal: 14, paddingVertical: 6 }, k.bg ? { backgroundColor: k.bg, boxShadow: kind === "primary" ? SHINE : "inset 0 1px 0 #ffffff40, 0 6px 20px -10px #11253266" } : glass, { opacity: disabled ? 0.52 : pressed ? 0.8 : 1 }]}>
      {icon ? <Icon name={icon} color={k.fg} /> : null}
      <T size={small ? 14 : 16} weight="700" color={k.fg} style={{ lineHeight: small ? 17 : 20, flexShrink: 1 }}>{children}</T>
      {iconRight ? <Icon name={iconRight} color={k.fg} /> : null}
    </Pressable>
  );
}

export function Round({ icon, text, label, onPress, size = 41, disabled, peach }: { icon?: IconName; text?: string; label: string; onPress: () => void; size?: number; disabled?: boolean; peach?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={4} onPress={onPress}
      style={({ pressed }) => [s.round, glass, { width: size, height: size, opacity: disabled ? 0.52 : pressed ? 0.7 : 1 }, peach && { backgroundColor: colors.peach }]}>
      {icon ? <Icon name={icon} size={size < 41 ? 19 : 22} /> : <T weight="700">{text}</T>}
    </Pressable>
  );
}

export function Chip({ children, on, onPress, role = "button" }: { children: string; on?: boolean; onPress: () => void; role?: "button" | "link" }) {
  return (
    <Pressable accessibilityRole={role} accessibilityState={{ selected: on }} hitSlop={4} onPress={onPress} style={[s.chip, glass, on && { backgroundColor: colors.peach }]}>
      <T size={13}>{children}</T>
    </Pressable>
  );
}

export const Panel = ({ children, style, dark }: { children: ReactNode; style?: StyleProp<ViewStyle>; dark?: boolean }) => <View style={[s.panel, dark && { backgroundColor: colors.navy, borderColor: colors.navy }, style]}>{children}</View>;
export const Actions = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.actions, style]}>{children}</View>;
export const Stack = ({ children, gap = 10, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ gap }, style]}>{children}</View>;
export const BoxIcon = ({ name, size = 42 }: { name: IconName; size?: number }) => <View style={[s.box, { width: size, height: size, borderRadius: size * 0.28 }]}><Icon name={name} size={size < 42 ? 18 : 22} /></View>;
export const Badge = ({ children }: { children: string }) => <View style={s.badge}><T size={11} weight="600">{children}</T></View>;
export const Empty = ({ children }: { children: ReactNode }) => <View style={s.empty}><T color={colors.slate}>{children}</T></View>;

export function Status({ children, error }: { children: ReactNode; error?: boolean }) {
  return <View accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite" style={[s.status, error && { backgroundColor: colors.errorBg }]}><T size={14} weight="600">{children}</T></View>;
}
export const FormError = ({ children }: { children: string }) => (children ? <T accessibilityRole="alert" accessibilityLiveRegion="polite" size={14} weight="600" color={colors.rust} style={{ marginTop: 10 }}>{children}</T> : null);

export function BackLink({ to }: { to: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Voltar" onPress={() => router.dismissTo(to)} style={s.back}>
      <Icon name="back" color={colors.slate} /><T size={14} weight="600" color={colors.slate}>Voltar</T>
    </Pressable>
  );
}

export function PageHead({ title, detail, back = "/" }: { title: string; detail?: string; back?: string | null }) {
  return (
    <View style={{ marginBottom: 18 }}>
      {back ? <View style={{ marginBottom: 12 }}><BackLink to={back} /></View> : null}
      <T h size={37}>{title}</T>
      {detail ? <T color={colors.slate} style={{ marginTop: 8 }}>{detail}</T> : null}
    </View>
  );
}

export function Row({ title, detail, icon, href, onPress, right, chevron }: { title: string; detail?: string; icon: IconName; href?: string; onPress?: () => void; right?: ReactNode; chevron?: boolean }) {
  const press = onPress ?? (href ? () => go(href) : undefined);
  return (
    <Pressable accessibilityRole={press ? "link" : undefined} disabled={!press} onPress={press} style={({ pressed }) => [s.row, pressed && { opacity: 0.75 }]}>
      <BoxIcon name={icon} />
      <View style={s.fill}>
        <T h size={16} accessibilityRole="text">{title}</T>
        {detail ? <T size={13} color={colors.slate} style={{ marginTop: 4 }}>{detail}</T> : null}
      </View>
      {right}
      {chevron ? <Icon name="next" size={16} /> : null}
    </Pressable>
  );
}

/** Cartão quadrado da tela inicial, em duas colunas. */
export function Tile({ title, detail, icon, href }: { title: string; detail: string; icon: IconName; href: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => go(href)} style={({ pressed }) => [s.row, s.tile, pressed && { opacity: 0.75 }]}>
      <BoxIcon name={icon} size={32} />
      <View style={s.fill}><T h size={14} accessibilityRole="text">{title}</T><T size={12} color={colors.slate} style={{ marginTop: 4 }}>{detail}</T></View>
      <Icon name="next" size={13} />
    </Pressable>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <View style={s.meter} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max, now: value }}>
      <View style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`, height: "100%", borderRadius: 9, backgroundColor: colors.orange }} />
    </View>
  );
}

export function ProgressCard({ days, total }: { days: number; total: number }) {
  const pct = String(Math.round((days / Math.max(1, total)) * 1000) / 10).replace(".", ",");
  return (
    <Pressable accessibilityRole="link" onPress={() => openTab("/plano")} style={[s.panel, { padding: 14 }]}>
      <View style={s.line}>
        <BoxIcon name="cal" />
        <View style={s.fill}><T h size={17} accessibilityRole="text">Plano anual da Bíblia</T><T size={13} color={colors.slate}>{days} de {total} dias concluídos</T></View>
        <T h size={23} accessibilityRole="text">{pct}%</T>
      </View>
      <Meter value={days} max={total} label="Dias concluídos do plano anual" />
    </Pressable>
  );
}

/** Como a navegação do site: cada aba recomeça a partir do início. */
export function openTab(href: string) {
  if (router.canDismiss()) router.dismissAll();
  if (href !== "/") router.push(href);
}

export function ListLine({ icon, title, detail, right, last }: { icon: IconName; title: string; detail: string; right?: ReactNode; last?: boolean }) {
  return (
    <View style={[s.line, { paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderColor: colors.line }]}>
      <BoxIcon name={icon} />
      <View style={s.fill}><T weight="700">{title}</T><T size={13} color={colors.slate}>{detail}</T></View>
      {right}
    </View>
  );
}

export interface Attendance { id: string; title: string; date: string; slot: Slot; checkedInAt: string }
export type Slot = "MORNING" | "EVENING";
export const SLOT_TIME: Record<Slot, string> = { MORNING: "9h às 9h50", EVENING: "17h às 17h50" };

export function AttendanceHistory({ rows }: { rows: Attendance[] }) {
  if (!rows.length) return <Empty>Seu primeiro check-in aparece aqui depois que você confirmar a presença.</Empty>;
  return <View>{rows.map((r, i) => <ListLine key={r.id} last={i === rows.length - 1} icon="check" title={r.title} detail={`${longDate(r.date)} · ${SLOT_TIME[r.slot]} · confirmado às ${brasiliaTime(r.checkedInAt)}`} right={<Badge>Confirmado</Badge>} />)}</View>;
}

// ───────── Formulários ─────────

const Field = ({ label, children }: { label: string; children: ReactNode }) => <View style={{ gap: 5, marginTop: 10 }}><T size={14} weight="600">{label}</T>{children}</View>;

export function Input({ label, invalid, style, ...props }: TextInputProps & { label: string; invalid?: boolean }) {
  return <Field label={label}><TextInput accessibilityLabel={label} placeholderTextColor={colors.slate} {...props} style={[s.input, props.multiline && { minHeight: 110, textAlignVertical: "top" }, invalid && { borderColor: colors.verseNumber }, style]} /></Field>;
}

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onChange(!checked)} style={s.checkRow}>
      <View style={[s.check, checked && { backgroundColor: colors.navy, borderColor: colors.navy }]}>{checked ? <Icon name="check" size={14} color={colors.cream} stroke={3} /> : null}</View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}

/** Equivalente ao <select> do site: abre a lista em uma folha. */
export function Select<V extends string | number>({ label, value, options, onChange, disabled }: { label: string; value: V | null; options: { value: V; label: string; short?: string }[]; onChange: (v: V) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const index = options.findIndex((o) => o.value === value);
  const current = options[index];
  const shown = current ? (current.short ?? current.label) : "Selecione";
  return (
    <Field label={label}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`} accessibilityHint="Abre a lista de opções" disabled={disabled} onPress={() => setOpen(true)} style={[s.input, s.line, { gap: 4, opacity: disabled ? 0.5 : 1 }]}>
        <T weight="600" numberOfLines={1} style={{ flex: 1 }}>{shown}</T><Icon name="down" size={14} />
      </Pressable>
      <Sheet open={open} title={label} onClose={() => setOpen(false)} flush>
        <FlatList data={options} keyExtractor={(o) => String(o.value)} style={{ flexShrink: 1 }} initialNumToRender={Math.max(20, index + 8)}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: item.value === value }} onPress={() => { setOpen(false); if (item.value !== value) onChange(item.value); }} style={[s.option, item.value === value && { backgroundColor: colors.peach }]}>
              <T weight={item.value === value ? "700" : "400"}>{item.label}</T>
            </Pressable>
          )} />
      </Sheet>
    </Field>
  );
}

/** Data (YYYY-MM-DD) ou hora (HH:MM) no seletor do sistema. */
export function DateField({ label, mode, value, onChange }: { label: string; mode: "date" | "time"; value: string; onChange: (v: string) => void }) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const asDate = mode === "time" ? new Date(2000, 0, 1, Number(value.slice(0, 2)), Number(value.slice(3, 5))) : value ? new Date(`${value}T12:00:00`) : new Date(1990, 0, 1);
  const pick = (d?: Date) => { if (d) onChange(mode === "time" ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); };
  const shown = mode === "date" && value ? value.split("-").reverse().join("/") : value || "Selecione";
  const [open, setOpen] = useState(false);
  const limits = mode === "date" ? { maximumDate: new Date() } : {};
  return (
    <Field label={label}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`} style={[s.input, { justifyContent: "center" }]}
        onPress={() => Platform.OS === "android" ? DateTimePickerAndroid.open({ value: asDate, mode, is24Hour: true, ...limits, onChange: (e, d) => { if (e.type === "set") pick(d); } }) : setOpen(true)}>
        <T weight="600">{shown}</T>
      </Pressable>
      {Platform.OS === "ios" ? (
        <Sheet open={open} title={label} onClose={() => { if (!value) pick(asDate); setOpen(false); }}>
          <DateTimePicker value={asDate} mode={mode} display="spinner" locale="pt-BR" themeVariant="light" {...limits} onChange={(_, d) => pick(d)} />
          <Actions><Btn onPress={() => { if (!value) pick(asDate); setOpen(false); }}>Pronto</Btn></Actions>
        </Sheet>
      ) : null}
    </Field>
  );
}

/** Folha inferior: substitui os diálogos do site. */
export function Sheet({ open, title, onClose, children, flush, height }: { open: boolean; title: string; onClose: () => void; children: ReactNode; flush?: boolean; height?: `${number}%` }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "#11253288" }]} accessibilityLabel="Fechar" accessibilityRole="button" onPress={onClose} />
        <View accessibilityViewIsModal style={[s.sheet, { maxHeight: "82%", height, paddingBottom: insets.bottom + (flush ? 0 : 16) }]}>
          <View style={s.sheetHead}>
            <T h size={21} style={{ flex: 1 }}>{title}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="close" /></Pressable>
          </View>
          {flush ? children : <View style={{ paddingHorizontal: 20 }}>{children}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Primeira carga: indicador ou erro com nova tentativa. */
export function Pending({ error, retry }: { error: string | null; retry: () => void }) {
  return error ? <Stack><Empty>{error}</Empty><Btn onPress={retry}>Tentar novamente</Btn></Stack> : <ActivityIndicator color={colors.orange} size="large" accessibilityLabel="Carregando" style={{ marginTop: 60 }} />;
}

export function Unavailable({ title, detail, what, note }: { title: string; detail: string; what: string; note: string }) {
  return (
    <>
      <PageHead title={title} detail={detail} />
      <Panel><View style={[s.badge, { alignSelf: "flex-start", backgroundColor: colors.navy }]}><T size={11} weight="600" color={colors.cream}>Em breve</T></View><T h size={25} style={{ marginTop: 19, marginBottom: 12 }}>{what}</T><T>{note}</T></Panel>
    </>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  line: { flexDirection: "row", alignItems: "center", gap: 11 },
  btn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", alignSelf: "flex-start", minHeight: 45, maxWidth: "100%", borderRadius: 99, paddingVertical: 9, paddingHorizontal: 17, borderWidth: 1, borderColor: "transparent" },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 99, borderWidth: 1 },
  chip: { minHeight: 36, justifyContent: "center", borderRadius: 99, borderWidth: 1, paddingVertical: 7, paddingHorizontal: 12 },
  panel: { borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.cream, padding: 15 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 9, marginTop: 15 },
  box: { alignItems: "center", justifyContent: "center", backgroundColor: colors.peach },
  badge: { alignSelf: "center", borderRadius: 99, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: colors.peach },
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: "#11253244", borderRadius: 14, padding: 18 },
  status: { marginTop: 13, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 11, backgroundColor: colors.peach },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 8, minHeight: 44, paddingRight: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 11, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.cream },
  tile: { flex: 1, gap: 6, paddingVertical: 9, paddingHorizontal: 7 },
  meter: { height: 7, marginTop: 12, borderRadius: 9, overflow: "hidden", backgroundColor: colors.track },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 9, backgroundColor: colors.cream, color: colors.navy, fontFamily: fonts["600"], fontSize: 16 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46, padding: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  check: { width: 21, height: 21, borderRadius: 4, borderWidth: 1.5, borderColor: colors.slate, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  option: { minHeight: 48, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  sheet: { backgroundColor: colors.cream, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" },
  sheetHead: { flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 10, paddingTop: 10, paddingBottom: 6 },
});
