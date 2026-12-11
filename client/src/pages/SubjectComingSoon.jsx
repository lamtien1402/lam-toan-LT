const SubjectComingSoon = ({ subject }) => (
	<div className="tm-page">
		<header className="tm-pagehead">
			<h1 className="tm-title">Môn {subject}</h1>
		</header>
		<div className="tm-state" role="status">
			<p>Nội dung môn {subject} đang cập nhật.</p>
		</div>
	</div>
);

export default SubjectComingSoon;
