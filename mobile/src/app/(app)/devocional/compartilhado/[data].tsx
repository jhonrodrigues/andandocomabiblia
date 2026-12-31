import { Redirect, useLocalSearchParams } from "expo-router";

export default function SharedDevotional() {
  const { data } = useLocalSearchParams<{ data: string }>();
  return <Redirect href={typeof data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data) ? { pathname: "/devocional/hoje", params: { data } } : "/"} />;
}
