import { ALLOWED, type Chosen, type Field } from '../engine/settings';
import { Choice } from './parts/Choice';
import { useHud } from './store';

const names: Record<string, string> = {
  ...{ true: 'Bật', false: 'Tắt', off: 'Tắt', soft: 'Nhẹ', full: 'Đủ' },
  ...{ low: 'Thấp', medium: 'Vừa', high: 'Cao', vermilion: 'Đỏ', yellow: 'Vàng' },
  ...{ flat: 'Gốc', phone: 'Điện thoại', headphones: 'Tai nghe' },
  ...{ 0: 'Tắt', 25: '25%', 50: '50%', 75: '75%', 100: 'Đủ' },
};
/** Of what the lake game can set, what the open world goes by. */
export const parts: [string, [Field, string, string?][]][] = [
  [
    'Hình ảnh',
    [
      ['quality', 'Chất lượng'],
      ['adaptive', 'Tự điều chỉnh', 'Giảm nét khi hình chậm'],
    ],
  ],
  [
    'Âm thanh',
    [
      ['sound', 'Tất cả'],
      ['effects', 'Kiếm và quái'],
      ['output', 'Nghe bằng'],
    ],
  ],
  [
    'Cảnh báo',
    [
      ['warning', 'Màu cảnh báo', 'Vàng dễ thấy hơn khi khó phân biệt đỏ và lục'],
      ['patterns', 'Thêm nét hoa văn', 'Vòng để đỡ, chấm cho vùng nện, sọc để tránh'],
    ],
  ],
  [
    'Chuyển động',
    [
      ['flashes', 'Chớp sáng'],
      ['looks', 'Đổi góc nhìn khi về bến'],
      ['rumble', 'Rung máy', 'Khi đỡ chuẩn hoặc trúng đòn'],
    ],
  ],
];

const worldParts: typeof parts = [
  ['Thế giới mở', [
    ['largeText', 'Chữ lớn'],
    ['fieldMusic', 'Nhạc thế giới', 'Không đổi nhạc ở sân hồ'],
    ['others', 'Tiếng người khác'],
    ['allyFx', 'Hiệu ứng bạn', 'Luôn giữ vùng trận và đòn địch'],
    ['shake', 'Rung góc nhìn'],
  ]],
];

/** The settings of the lake game, kept in the same place, in the words of the open world. */
export function WorldSettings({
  sound,
  preview,
  set,
  say,
}: {
  sound: string;
  preview?: boolean;
  set: (change: Chosen) => void;
  say: (text: string) => string;
}) {
  const settings = useHud((s) => s.settings);
  return (
    <>
      <p>Dùng chung với sân hồ. Thay đổi có hiệu lực ngay.</p>
      {(preview ? [...parts, ...worldParts] : parts).map(([title, lines]) => (
        <section key={title}>
          <h3 className="display">{title}</h3>
          {lines.map(([field, label, hint]) => {
            const labels: Record<string, string> = field === 'allyFx' ? { full: 'Đủ', soft: 'Gọn', off: 'Tối thiểu' } : names;
            const allowed: readonly (string | number | boolean)[] = ALLOWED[field];
            return (
              <div key={field} className="settings__line">
                <p className="settings__label">
                  {say(label)}
                  {hint && <span className="settings__hint">{hint}</span>}
                </p>
                <Choice
                  label={say(label)}
                  className="choice--words"
                  value={field === 'sound' ? sound : String(settings[field])}
                  options={allowed.map((each) => ({
                    value: String(each),
                    name: labels[String(each)],
                    content: (
                      <>
                        {field === 'warning' && (
                          <span className="settings__sample" data-color={each} aria-hidden="true" />
                        )}
                        {labels[String(each)]}
                      </>
                    ),
                  }))}
                  onChange={(to) => set({ [field]: allowed.find((each) => String(each) === to) })}
                />
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
