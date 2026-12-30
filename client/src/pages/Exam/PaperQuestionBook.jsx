import { useState } from "react";
import MathText from "../../components/MathText";

const labels = {
	mcq: "Trắc nghiệm",
	tf: "Đúng / Sai",
	short: "Trả lời ngắn",
	matching: "Nối cột",
	essay: "Tự luận",
};
const partNumbers = { mcq: "I", tf: "II", short: "III", matching: "IV", essay: "V" };

function InkMark({ label, children }) {
	const [circled, setCircled] = useState(false);
	return <button type="button" className="tm-paper-ink-mark" aria-label={label} aria-pressed={circled}
		title="Khoanh nháp trên đề" onClick={() => setCircled((value) => !value)}>{children}</button>;
}

export default function PaperQuestionBook({ questions, title, duration, examCode, student, candidateNumber }) {
	const parts = [...new Set(questions.map((question) => question.type || "mcq"))];
	return (
		<main className="tm-paper-document" aria-label="Đề thi dạng giấy">
			<div className="tm-paper-book">
				<header className="tm-paper-book__header">
					<div className="tm-paper-book__heading">
						<div className="tm-paper-book__issuer">
							<strong>Dạy Toán LT</strong>
							<span>Đề thi thử</span>
						</div>
						<div className="tm-paper-book__exam">
							<h2>{title}</h2>
							<p><strong>Môn thi: Toán</strong></p>
							<p><em>Thời gian làm bài: {duration} phút, không kể thời gian phát đề</em></p>
						</div>
					</div>
					<div className="tm-paper-book__details">
						<div className="tm-paper-book__candidate">
							<p>Họ, tên thí sinh: <b>{student}</b></p>
							<p>Số báo danh: <strong className="tm-paper-candidate-number">{candidateNumber}</strong></p>
						</div>
						<div className="tm-paper-book__code"><strong>Mã đề:</strong>{examCode && <span>{examCode}</span>}</div>
					</div>
				</header>
				{parts.map((type) => (
					<section key={type}>
						<h3>Phần {partNumbers[type]}. {labels[type]}</h3>
						{questions.map((question, index) => ({ question, index }))
							.filter(({ question }) => (question.type || "mcq") === type)
							.map(({ question, index }, position) => {
							const image = question.image || question.imageUrl || question.img;
							return (
								<article className="tm-paper-question" key={question._id || index} id={`question-${index + 1}`}>
									<div className="tm-math-scroll"><b>Câu {position + 1}.</b> <MathText>{question.content}</MathText></div>
									{image && <img src={image} alt={`Hình minh họa câu ${position + 1}`} loading="lazy" draggable={false} />}
									{type === "mcq" && <ul className="tm-paper-question__choices">
										{(question.options || []).map(({ label, text }) => (
											<li key={label} className="tm-math-scroll">
												<InkMark label={`Khoanh nháp câu ${position + 1}, phương án ${label}`}>{label}</InkMark> <MathText>{text}</MathText>
											</li>
										))}
									</ul>}
									{type === "tf" && <ul className="tm-paper-question__choices" data-stacked>
										{(question.statements || []).map(({ key, text }) => (
											<li key={key} className="tm-math-scroll">
												<b>{key})</b> <MathText>{text}</MathText>
												<span className="tm-paper-ink-choices">
													{["Đúng", "Sai"].map((choice) => (
														<InkMark key={choice} label={`Khoanh nháp câu ${position + 1}, ý ${key}, ${choice}`}>{choice}</InkMark>
													))}
												</span>
											</li>
										))}
									</ul>}
									{type === "matching" && <div className="tm-paper-question__matching">
										{[question.matching?.leftItems, question.matching?.rightItems].map((items, column) => (
											<div key={column}><b>Cột {column + 1}</b>
												<ul className="tm-paper-question__choices" data-stacked>
													{(items || []).map(({ key, text }) => <li key={key} className="tm-math-scroll"><b>{key}.</b> <MathText>{text}</MathText></li>)}
												</ul>
											</div>
										))}
									</div>}
								</article>
							);
						})}
					</section>
				))}
			</div>
		</main>
	);
}
