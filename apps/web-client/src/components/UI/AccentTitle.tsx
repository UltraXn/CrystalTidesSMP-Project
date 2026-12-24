interface AccentTitleProps {
  title: string;
  /** Part of `title` to emphasise. Ignored when the title does not contain it. */
  accent: string;
}

export default function AccentTitle({ title, accent }: Readonly<AccentTitleProps>) {
  const start = accent ? title.indexOf(accent) : -1;
  if (start === -1) return <>{title}</>;

  return (
    <>
      {title.slice(0, start)}
      <em>{accent}</em>
      {title.slice(start + accent.length)}
    </>
  );
}
