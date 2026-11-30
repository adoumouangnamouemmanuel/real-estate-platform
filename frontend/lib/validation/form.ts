/** Use application copy instead of browser-language-dependent validation popovers. */
export function getFormValidationMessage(form: HTMLFormElement): string | null {
  for (const control of Array.from(form.elements)) {
    if (
      !(
        control instanceof HTMLInputElement ||
        control instanceof HTMLSelectElement ||
        control instanceof HTMLTextAreaElement
      ) ||
      !control.willValidate
    )
      continue;
    control.removeAttribute("aria-invalid");
    if (control.validity.valid) continue;
    control.setAttribute("aria-invalid", "true");
    control.focus();
    if (
      control.validity.typeMismatch &&
      control instanceof HTMLInputElement &&
      control.type === "email"
    )
      return "Enter a valid email address.";
    if (control.validity.valueMissing)
      return "Complete the required fields and consent before continuing.";
    return "Check the highlighted field and try again.";
  }
  return null;
}
