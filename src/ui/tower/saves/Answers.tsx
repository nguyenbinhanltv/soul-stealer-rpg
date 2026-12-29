/** The answers to what a page is about. They stay in sight under the list, however long it is. */
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Foot } from '../../parts/Confirm';

export function Answers({ children }: { children: ReactNode }) {
  const foot = useContext(Foot);
  const row = (
    <div className="saves-answers" role="group">
      {children}
    </div>
  );
  return foot ? createPortal(row, foot) : row;
}
