const FieldError = ({ message }) =>
	message ? (
		<p
			className="tm-field-error"
			role="alert">
			{message}
		</p>
	) : null;

export default FieldError;
