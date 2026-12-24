/** One line to type into, with a button that hands it over. */
import { useId, useState, type FormEvent } from 'react';

interface LineFormProps {
  label: string;
  /** What the button says. */
  action: string;
  initial?: string;
  maxLength: number;
  /** A code rather than a name: capitals, and nothing the browser remembers. */
  code?: boolean;
  onSubmit(text: string): void;
}

export function LineForm({ label, action, initial = '', maxLength, code = false, onSubmit }: LineFormProps) {
  const [text, setText] = useState(initial);
  const field = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(text);
  };
  return (
    <form className="line" onSubmit={submit}>
      <label className="menu__label" htmlFor={field}>
        {label}
      </label>
      <div className="line__row">
        <input
          id={field}
          className="line__field"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={maxLength}
          autoComplete={code ? 'off' : 'nickname'}
          autoCapitalize={code ? 'characters' : 'words'}
          spellCheck={false}
          enterKeyHint="done"
        />
        <button type="submit" className="button display">
          {action}
        </button>
      </div>
    </form>
  );
}
