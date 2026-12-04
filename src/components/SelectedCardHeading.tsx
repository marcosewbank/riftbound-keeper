import { CardImage } from "@/components/CardImage";

export function SelectedCardHeading({
  name,
  image,
  landscape = false,
}: {
  name: string;
  image: string;
  landscape?: boolean;
}) {
  return (
    <span className="selected-card">
      <CardImage src={image} alt="" sizes="48px" landscape={landscape} />
      <p>{name}</p>
    </span>
  );
}
