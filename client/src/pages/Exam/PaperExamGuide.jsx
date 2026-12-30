import { useEffect, useRef } from "react";
import { PaperMarkExample } from "./PaperAnswerSheet";

export default function PaperExamGuide({ onBack, onStart, closing, isTest }) {
	const heading = useRef(null);
	useEffect(() => { heading.current?.focus(); }, []);

	return (
		<section className="tm-paper-guide" role="dialog" aria-modal="true" aria-labelledby="tm-paper-guide-title">
			<div className="tm-paper-guide__body">
				<h2 id="tm-paper-guide-title" tabIndex={-1} ref={heading}>Hướng dẫn tô phiếu môn Toán</h2>
				<h3>Ví dụ phiếu đã tô</h3>
				<PaperMarkExample />
				<p><b>25</b> tô 2, 5 rồi bỏ trống hai cột cuối. <b>−3,5</b> tô dấu trừ, 3, dấu phẩy, 5. <b>0,25</b> tô 0, dấu phẩy, 2, 5.</p>
				<p>Cách điền và tô theo mẫu phiếu thi tốt nghiệp THPT môn Toán từ năm 2025. Khi làm đề thử, hãy nhìn số câu thực tế của từng phần.</p>
				<p className="tm-paper-guide__timer-note">Với lượt thi mới, đồng hồ bắt đầu sau khi em xác nhận vào thi. Nếu tiếp tục lượt cũ, đồng hồ dùng thời gian còn lại.</p>

				<h3>1. Điền thông tin trên phiếu</h3>
				<p>Trên giấy, dùng bút bi xanh hoặc đen để điền kỳ thi, bài thi, ngày thi, hội đồng thi, điểm thi, phòng thi, họ tên, ngày sinh và ký tên ở mục 6. Trong bản giả lập, bấm vào từng dòng để gõ.</p>
				<p>Ở mục 7 và 8, ghi mỗi chữ số của số báo danh và mã đề vào một ô vuông, từ trái sang phải. Sau đó tô ô tròn ở hàng mang cùng chữ số ngay bên dưới. Ghi và tô đủ cả số <b>0</b> ở đầu.</p>
				{isTest ? <p>Tài khoản Test có thể bỏ qua số báo danh và mã đề khi nộp. Phần viết và phần tô của câu trả lời ngắn vẫn phải khớp từng ô.</p> : <>
					<p>Trên web, điền đủ thông tin thí sinh trên phiếu. Số báo danh được cấp trên đầu đề. Em cần ghi và tô đúng số này trước khi nộp.</p>
					<p>Mỗi lượt thi giấy có mã đề riêng ở đầu đề. Nếu tô sai hoặc bỏ trống mã đề, bài thi được 0 điểm.</p>
				</>}

				<h3>2. Tô đáp án từng phần</h3>
				<p>Trên giấy, dùng bút chì đen 2B trở lên. Trên web, giữ chuột trái và rê qua lại đến khi ô đen hẳn. Trên màn hình cảm ứng, giữ và rê ngón tay. Có thể dùng Tab rồi nhấn Enter để tô bằng bàn phím.</p>
				<ul>
					<li><b>Phần I · Trắc nghiệm.</b> Mẫu đề Toán có 12 câu. Tô một ô A, B, C hoặc D trên đúng dòng của câu. Để trống dòng 13–40 nếu đề chỉ có 12 câu.</li>
					<li><b>Phần II · Đúng/Sai.</b> Mẫu đề có 4 câu. Ở từng ý a), b), c), d), tô một ô Đúng hoặc Sai. Để trống các câu 5–8 nếu đề chỉ có 4 câu.</li>
					<li><b>Phần III · Trả lời ngắn.</b> Mẫu đề có 6 câu, mỗi câu tối đa 4 ký tự. Ghi từng ký tự vào ô trên cùng rồi tô ô tương ứng bên dưới, bắt đầu từ cột đầu bên trái. Dấu trừ ở cột 1, dấu phẩy thập phân ở cột 2 hoặc 3. Các cột còn dư bên phải để trống. Trên web, chỉ phần tô được chấm.</li>
				</ul>

				<h3>3. Trước khi nộp</h3>
				<p>Tô đậm, kín và đều trong viền ô. Tránh gạch chéo hoặc đánh dấu tích. Khi đổi đáp án, tẩy sạch ô cũ trước. Trên web, bật <b>Tẩy ô</b> rồi bấm vào ô đã tô. Dấu khoanh trên đề chỉ để nháp. Với trả lời ngắn, từng ký tự viết ở hàng trên phải khớp với ô tô ngay dưới cùng cột thì câu mới được chấm.</p>
				<p>Khi thi trên giấy, giữ phiếu phẳng, sạch và tránh viết đè lên các ô vuông đen dùng để định vị khi quét.</p>
			</div>
			<div className="tm-paper-guide__actions">
				<button type="button" className="tm-btn tm-btn--ghost" onClick={onBack} disabled={closing}>Quay lại</button>
				<button type="button" className="tm-btn tm-btn--primary" onClick={onStart} disabled={closing}>Em sẵn sàng · Vào thi</button>
			</div>
		</section>
	);
}
