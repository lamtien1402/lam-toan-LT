import Swal from "sweetalert2";

export const confirmDialog = ({
	title,
	text,
	confirmText = "Xác nhận",
	cancelText = "Hủy",
	danger = false,
	icon = "warning",
}) =>
	Swal.fire({
		icon,
		title,
		text,
		showCancelButton: true,
		confirmButtonText: confirmText,
		cancelButtonText: cancelText,
		confirmButtonColor: danger ? "#b42318" : "#176b55",
		cancelButtonColor: "#64748b",
		reverseButtons: true,
		focusCancel: true,
		buttonsStyling: false,
		customClass: {
			popup: "tm-swal-popup",
			title: "tm-swal-title",
			confirmButton: danger
				? "tm-swal-confirm tm-swal-confirm--danger"
				: "tm-swal-confirm",
			cancelButton: "tm-swal-cancel",
		},
	}).then((result) => result.isConfirmed);
