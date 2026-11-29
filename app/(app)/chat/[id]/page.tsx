import ChatRoom from "@/components/ChatRoom";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatRoom key={id} id={id} />;
}
