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

/** The Vietnamese words in an English text that are no name. */
export const foreign = (text: string) => (text.replace(known, '').match(/\p{L}+/gu) ?? []).filter((word) => letter.test(word));
