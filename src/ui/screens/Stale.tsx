import { useRef } from 'react';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';

/** After a release the old files are gone, and a page from before cannot fetch the ones it had not opened yet. */
export function Stale() {
  const reload = useRef<HTMLButtonElement>(null);
  useFocusWhen(true, reload);
  return (
    <div className="failure" role="alert" lang="vi">
      <h1 className="failure__title display">Chưa vào được Thế giới mở</h1>
      <p className="failure__message">Trò chơi vừa có bản mới hoặc mạng vừa ngắt. Tải lại trang để vào tiếp.</p>
      <Button ref={reload} primary onClick={() => location.reload()}>
        Tải lại
      </Button>
    </div>
  );
}
