# Giám khảo mù và người phê

## Chia ảnh

```bash
node scripts/verify/vfx/bo-phieu.mjs chia --cu artifacts/vfx/vong/N/cu --moi artifacts/vfx/vong/N/moi --ra artifacts/vfx/vong/N/phieu
```

Cần ít nhất 6 cặp; một chiêu cho 6 hoặc 8 cặp, hai chiêu cho 16. Đổi hai chiêu một lần thì bớt còn khoảng 10 cặp, đủ cả ba chế độ. Chấm lại sau khi sửa thì chụp với `--them` để có người, mùa và hạt chưa dùng. Khóa nằm ở `phieu.khoa.json`. **Không đưa đường dẫn đó cho ai.**

## Gọi giám khảo

Ba agent mới cùng lúc, `general-purpose`, `model: sonnet`. Không dùng `fork`, vì nó biết bạn đang làm gì. Điền đường dẫn tuyệt đối vào mẫu này và không thêm gì:

```text
You are judging pairs of pictures from a dark-fantasy action game seen from above. Look only inside this
folder: <ĐƯỜNG DẪN>/gkK . Do not open any other file of the project, and do not search for how the pictures were made.

Each pair NN-A.jpg and NN-B.jpg shows one and the same skill in two versions. A picture is a sheet of eight
moments from the camera of the game, in reading order. "+12" means twelve frames after the key, at 60 a second.

First look at these three pictures. They show the character of the game, though the owner has not named them as
the model: <GỐC>/docs/images/issen.jpg, <GỐC>/docs/images/dragon.jpg, <GỐC>/docs/images/book.jpg

What the owner likes: ink painting with strong contrast; a skill is a brush stroke with ink outside and light
inside; one very short brightest moment exactly where and when the blow lands, which goes out fast and leaves a
trace; fighter, foes and red danger signs can be seen at all times.
Two ways to fail, both lose: GLARING (white patches over the fighters, soft round halos, particles everywhere)
and PALE (only dust or thin lines, no telling where it hits, a grey veil).

For each pair answer: in which version is the skill closer to this taste, as a player would see it in a fight?
Say "same" if you see no real difference. Some pairs are identical.
Also check: is a fighter, a foe or a red danger sign hard to see in A, in B, in both or in none?
Judge only what you see. Ignore file names and order.

Write <ĐƯỜNG DẪN>/gkK/phieu.txt, one line for each pair and nothing else:
NN | A, B or same | low or high | A, B, both or none | reason in under 20 words, naming the moment
Your last message: only "done".
```

## Đếm

```bash
node scripts/verify/vfx/bo-phieu.mjs dem --ra artifacts/vfx/vong/N/phieu
```

- **Cặp không đổi:** cặp giống nhau từng điểm ảnh thì không có gì để chọn, nên không vào phiếu (`bo-phieu.mjs chia` tự bỏ ra và in tên); nhật ký ghi "không đổi". Vẫn luôn có một cặp giống hệt để bắt giám khảo chọn bừa.
- **Luật thường:** giữ khi bản mới được hơn 2/3 tổng số phiếu, được đa số giám khảo, và không chế độ nào thua.
- `--luat hoa`: chỉ cho sửa lỗi hoặc tăng tốc không nhằm đổi vẻ ngoài. Hòa là đủ.
- Lỗi vỡ hình thấy ngay: một agent mới xem là đủ.
- "CHẤM LẠI" thì gọi ba người mới, không hỏi lại người cũ.

Đừng sửa lời hỏi cho hợp kết quả. Muốn đổi lời hỏi thì thử lại như dưới đây rồi ghi vào sổ.

## Thử lời hỏi

Một lần trước phiếu đầu tiên, và mỗi khi đổi lời hỏi. Lấy ảnh tốt, làm hỏng một nửa bằng ánh sáng cháy và một nửa bằng màn xám, rồi để giám khảo chấm bản hỏng như bản mới:

```bash
python scripts/verify/vfx/hong.py artifacts/vfx/vong/N/cu artifacts/vfx/thu-loi-hoi
node scripts/verify/vfx/bo-phieu.mjs chia --cu artifacts/vfx/thu-loi-hoi/cu --moi artifacts/vfx/thu-loi-hoi/moi --ra artifacts/vfx/thu-loi-hoi/phieu
```

Khi đếm, cả cảnh `chay` lẫn cảnh `nhat` phải thua. Cảnh nào thắng thì lời hỏi sai.

## Người phê, mỗi 3 vòng

Một agent mới, không biết bạn vừa làm gì:

```text
You are a strict critic for the skill effects of the three player classes in Hồn Kiếm. Do not edit any file except
<GỐC>/artifacts/vfx/phe/N.md .

Work in <GỐC>. Take your own pictures with
  node scripts/verify/vfx/chup.mjs --ra artifacts/vfx/phe/N --cong 5840 --chieu <4 chiêu: 2 vừa sửa, 2 điểm thấp nhất>
and film with scripts/verify/vfx/mo.mjs or thap.mjs (usage at the top of each). Do not use the builder's pictures.

Read docs/loop-vfx/GU-CHIEU.md. Do not argue against "Đã chốt". Holding still for a few frames at a hit, and blows in
the Arena landing at tick 50, are intended.

Where docs/loop-vfx/THAM-KHAO.md names a reference for a skill, open its link and compare its frame of the hit with
ours: what is missing, at which frame? Do not save or copy anything of it into the project.

Judge especially: does the brightest frame coincide with the hit? Could you tell class and skill with the colour
taken away? Is it the same skill in all three modes?

Write in Vietnamese: what got better, in two sentences; the defects, each with picture, frame and a measurement where
possible; at most five fixes, ranked by what the player gains, each with how to tell that it worked. Be honest about
the gap to a shipped action game. Do not pad the list.
```

Cách sửa họ nêu là phỏng đoán. Nó vào hàng đợi và vẫn phải qua phiếu.
