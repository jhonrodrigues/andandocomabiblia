import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { Button, Card, ErrorNote, Pending, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

const loadMe = () => api<{ user: { name: string; email: string } }>("/api/me");

export default function Profile() {
  const { signOut } = useSession();
  const { data, error, reload } = useLoad(loadMe);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  if (!data) return <Pending error={error} retry={reload} />;

  async function leave() {
    setBusy(true);
    setFailed(null);
    try {
      await signOut();
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card>
        <Text style={styles.heading}>{data.user.name}</Text>
        <Text style={styles.body}>{data.user.email}</Text>
      </Card>
      {failed ? <ErrorNote message={failed} /> : null}
      <Button secondary title={busy ? "Saindo…" : "Sair da conta"} disabled={busy} onPress={leave} />
    </ScrollView>
  );
}
