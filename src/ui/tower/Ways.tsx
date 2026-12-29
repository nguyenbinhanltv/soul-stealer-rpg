/** What can be done from a page, each with a line on what comes of it. */
import { Fragment } from 'react';

export interface WayOut {
  name: string;
  text: string;
  go(): void;
}

export function Ways({ ways }: { ways: readonly (WayOut | false | null | undefined)[] }) {
  return (
    <ul className="page-ways">
      {ways.map((way, i) => (
        <Fragment key={i}>
          {way && (
            <li>
              <button type="button" onClick={way.go} onKeyDown={(event) => event.repeat && event.preventDefault()}>
                <span className="page-ways__name display">{way.name}</span>
                <span className="page-ways__text">{way.text}</span>
              </button>
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  );
}
