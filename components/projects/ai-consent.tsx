type Props = {
  content: "message" | "conversation";
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
};

export function AiConsent({ content, checked, disabled, onChange }: Props) {
  return (
    <>
      <p className="ai-privacy">
        {content === "message"
          ? "AI can spot missing details and suggest questions. Only your message is shared with an external AI service."
          : "Only this conversation is shared with an external AI service. Your notes and proposal stay private."}{" "}
        The service may briefly keep the text to investigate errors or misuse.
      </p>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        Allow AI to review this {content}.
      </label>
    </>
  );
}
