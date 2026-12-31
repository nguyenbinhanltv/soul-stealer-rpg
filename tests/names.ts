/**
 * What keeps its Vietnamese name in English: places, people, skills, realms and a few things. Everything else on an
 * English page is English, so any other word with a Vietnamese letter there is a line nobody has translated.
 */
const names = `
  Hồn Kiếm, Tiếng Việt
  Bến Đèn, Băng Hồ, Vong Thuyền, Quỷ Môn, Miếu cổ, Kiếm Đường
  Tầm, Lâm, Vân
  Thạch Vệ, Thạch Quỷ, Hộ Hồn, Chủ đèn, Đôi quỷ, Tướng giữ chuông, Thạch tướng
  Nguyệt Đao, Kinh Lôi, Phá Sơn, Liên Kình, Điểm Kình, Băng Kình, Phong Trận, Lôi Trận, Thạch Trận
  Huyền Nguyệt, Khép Nguyệt, Thốn Lôi, Điểm Tinh
  Phi Kiếm, Song Kình, Bày Trận, Phản Kiếm, Phản Quyền, Phản Phù, Lướt Kiếm, Lướt Quyền, Lướt Phù
  Lãng Khách, Hồn Chủ, Kiếm Khách, Kiếm Hào, Kiếm Thánh, Kiếm Ma, Quyền Khách, Quyền Hào, Quyền Thánh, Quyền Ma, Trận Khách, Trận Hào, Trận Thánh, Trận Ma
  Tĩnh Thủy, Lưu Thủy, Nhất Thiểm, Xuyên Vân, Vạn Kiếm Quy Tông, Vạn Kiếm, Kiếm Luân, Kiếm Trận, Phản Kiếm Liên Hoàn
  Hộ Thể, Phát Kình, Địa Chấn, Liên Hoàn, Xuyên Tâm, Đẩy Sơn, Toàn Phong, Di Trận, Đại Trận, Khai Trận, Nội Lực, Pháp Lực, Lôi Kiếm, Lôi Quyền
  Phong Bộ, Lôi Ấn, Tam Nguyệt, Minh Kính, Hồn Hỏa, Huyết Liên, Ngự Kiếm, Thiết Cốt, Dư Chấn, Hồi Kình
  Phong Lôi, Nguyệt Kiếm, Thủy Hỏa, Liên Giáp, Chấn Kình, Tụ Linh, Trận Nhãn, Song Trận
  Tá Lực, Truy Ảnh, Trấn Lộ, Mượn Lực, Giữ Nhịp, Trả Kiếm, Trả Quyền, Trả Phù
  Đón Kiếm, Đón Đòn, Qua Bóng, Ba Nhịp, Tam Thức, Dưỡng Kiếm, Dưỡng Quyền, Dưỡng Trận, Quy Chân, Minh Tâm, Thông Huyền
  Bình Minh, Sương Mai, Kiếm Vô Trần, Quyền Vô Trần, Bút Vô Trần, Kiếm Bất Động, Quyền Bất Động, Bút Bất Động
  Giao Long, Vạn Cốt, Cửu Vĩ Hồ, Vực Rồng, Đồi Xương, Động Hồ Ly
  Áo Lá Trúc, Áo Mây Trôi, Áo Giữ Than, Áo Bóng Lò, Áo Đưa Đò, Áo Vạn Cốt
  Ngọc Giọt Sương, Ngọc Lặng, Ngọc Song Đăng, Ngọc Vọng Chuông, Ngọc Giao Long, Ngọc Hồ Ly, Ngọc trai, Bùa lửa
  Kiếm trúc, Bút trúc, Quấn vải, Dây buộc, Nhật kiếm, Nhật quyền, Nhật bút, Vũ kiếm, Vũ quyền, Vũ bút
  Kiếm Phổ Kỹ Năng, Kiếm Phổ, Họa Quyển, Nhật Luyện, Thập Quan, Viễn Chinh Tứ Quý, Tứ Quý
  Phá Mê, Sát Khí, Vượt Kiếp, Ảo Ảnh`
  .split(/[,\n]/)
  .map((name) => name.trim())
  .filter(Boolean)
  .sort((a, b) => b.length - a.length);
const known = new RegExp(`(?<!\\p{L})(${names.join('|')})(?!\\p{L})`, 'giu');
const letter = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

/** What a Vietnamese word can be made of, without its accents: how it begins, its vowels, and how it ends. */
const syllable =
  /^(b|ch?|d|gh?|gi|h|kh?|l|m|ngh?|nh?|ph?|qu|r|s|th?|tr|v|x)?(uy[eau]|[iy]eu|oa[iy]|oeo|uo[iu]|ua[yu]|[iy][ae]|iu|a[iouy]|e[ou]|o[aeio]|u[aeiouy]|[aeiouy])(ch?|m|ng?|nh|p|t)?$/;
/** What players of every language call by its own name. */
const everywhere = /^(card|cookie|English|Esc|FPS|GPU|III|JSON|PvE|tab|UTC|WebGL)$/i;
/** The words in a Vietnamese text that cannot be Vietnamese. What is as short as "HP" is not looked at. */
export const strange = (text: string) =>
  (text.match(/\p{L}{3,}/gu) ?? []).filter((word) => !everywhere.test(word) && !syllable.test(word.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()));

/** The Vietnamese words in an English text that are no name. */
export const foreign = (text: string) => (text.replace(known, '').match(/\p{L}+/gu) ?? []).filter((word) => letter.test(word));
