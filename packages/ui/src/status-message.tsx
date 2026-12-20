type StatusMessageProps = {
  readonly title: string;
  readonly description: string;
};

export function StatusMessage({ title, description }: StatusMessageProps) {
  return (
    <section role="status" className="rounded-xl border border-current/15 p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm opacity-75">{description}</p>
    </section>
  );
}
