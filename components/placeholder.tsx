import { Card } from "@/components/ui";
import { Suits } from "@/components/logo";

export function Placeholder({ title, heading, text }: { title: string; heading: string; text: string }) {
  return (
    <div>
      <h1 className="font-display mb-6 text-3xl font-semibold">{title}</h1>
      <Card className="rail flex flex-col items-center gap-3 px-6 py-14 text-center">
        <Suits className="text-2xl" />
        <p className="font-medium">{heading}</p>
        <p className="max-w-md text-sm text-muted-foreground">{text}</p>
      </Card>
    </div>
  );
}
