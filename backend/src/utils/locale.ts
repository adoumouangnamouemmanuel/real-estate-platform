import type { Request } from "express";

export function requestLanguage(request: Request): "en" | "fr" {
  return request.acceptsLanguages("en", "fr") === "fr" ? "fr" : "en";
}

const french: Record<string, string> = {
  "Choose a city in the selected country": "Choisissez une ville du pays sélectionné.",
  "Re-enter the city after changing country": "Saisissez à nouveau la ville après avoir changé de pays.",
  "Complete both fields in each extra detail, or remove the empty row.": "Complétez les deux champs de chaque caractéristique ou supprimez la ligne vide.",
  "Remove the image from its profile before deleting it": "Retirez l’image de son profil avant de la supprimer.",
  "This profile changed. Reload before saving again.": "Ce profil a été modifié. Rechargez-le avant de l’enregistrer à nouveau.",
  Unauthorized: "Veuillez vous connecter.",
  Forbidden: "Vous n’avez pas accès à cette ressource.",
  "Resource not found": "Ressource introuvable.",
  "Resource not found.": "Ressource introuvable.",
  "Validation failed": "Vérifiez les champs du formulaire.",
  "Invalid email or password": "Adresse e-mail ou mot de passe incorrect.",
  "Account access is suspended.": "L’accès à ce compte est suspendu.",
  "An account with this email already exists":
    "Un compte utilise déjà cette adresse e-mail.",
  "Choose an available city.": "Choisissez une ville disponible.",
  "City not found": "Ville introuvable.",
  "District must belong to the selected city":
    "Le quartier doit appartenir à la ville sélectionnée.",
  "Contact is not available": "Le contact n’est pas disponible.",
  "An amenity does not apply to this category.":
    "Un équipement ne correspond pas à cette catégorie.",
  "Unknown amenity": "Équipement inconnu.",
  "Appointment status changed or this transition is not allowed.":
    "Le statut de la visite a changé ou cette modification n’est pas autorisée.",
  "Choose a future time within 90 days, including its time zone.":
    "Choisissez un horaire futur dans les 90 jours, avec son fuseau horaire.",
  "Email delivery is currently unavailable.":
    "L’envoi d’e-mails est actuellement indisponible.",
  "Email service is not configured.":
    "Le service de messagerie est indisponible.",
  "Image storage is not configured.":
    "Le stockage des images est indisponible.",
  "Image storage is temporarily unavailable. Please retry.":
    "Le stockage des images est temporairement indisponible. Veuillez réessayer.",
  "Invalid image content": "Le contenu de l’image n’est pas valide.",
  "Invalid listing transition":
    "Ce changement de statut de l’annonce n’est pas autorisé.",
  "Invalid pagination.": "Les paramètres de pagination ne sont pas valides.",
  "Invalid proxy request": "La requête n’est pas valide.",
  "Invalid upload folder": "La destination du fichier n’est pas valide.",
  "Invalid upload identifier": "L’identifiant du fichier n’est pas valide.",
  "Listing cannot be deleted": "Cette annonce ne peut pas être supprimée.",
  "Listing not found": "Annonce introuvable.",
  "Property not found": "Bien introuvable.",
  "Property is no longer available": "Ce bien n’est plus disponible.",
  "Media must belong to your account":
    "Les images doivent appartenir à votre compte.",
  "Duplicate media": "Images en double.",
  "No file uploaded": "Aucun fichier envoyé.",
  "Notification not found": "Notification introuvable.",
  "Only JPEG, PNG, and WebP images are allowed":
    "Seules les images JPEG, PNG et WebP sont acceptées.",
  "Only single-frame JPEG, PNG and WebP images are supported":
    "Seules les images JPEG, PNG et WebP non animées sont acceptées.",
  "Provide a unique Idempotency-Key.": "Réessayez avec une nouvelle demande.",
  "Remove the image from its listing before deleting it":
    "Retirez l’image de son annonce avant de la supprimer.",
  "This request key was already used for another request.":
    "Cette demande a déjà été utilisée pour une autre opération.",
  "This reset link is invalid or has expired.":
    "Ce lien de réinitialisation n’est pas valide ou a expiré.",
  "Too many requests. Please try again later.":
    "Trop de demandes. Veuillez réessayer plus tard.",
  "Unable to decode image": "Impossible de lire cette image.",
  "Upload not found": "Fichier introuvable.",
  "Viewing link expired or invalid":
    "Le lien de visite a expiré ou n’est pas valide.",
  "Viewing requests are temporarily unavailable.":
    "Les demandes de visite sont temporairement indisponibles.",
  "Your provider application must be approved before publication.":
    "Votre candidature de prestataire doit être approuvée avant de publier.",
  "Invalid request or upload": "La requête ou le fichier n’est pas valide.",
  "An internal server error occurred.":
    "Une erreur du serveur s’est produite. Veuillez réessayer.",
};

/** Translate system errors only. Codes, paths and user-authored content stay stable. */
export function localizeError(message: string, language: "en" | "fr"): string {
  if (language === "en") return message;
  if (message.startsWith("Complete these fields before publishing: ")) {
    const labels: Record<string, string> = {
      title: "titre",
      description: "description",
      address: "adresse",
      currency: "devise",
      feesDescription: "frais et conditions",
      city: "ville",
      photos: "photos",
      price: "prix",
      rentPeriod: "période de location",
      landSize: "surface du terrain",
    };
    return (
      "Complétez ces champs avant de publier : " +
      message
        .slice("Complete these fields before publishing: ".length)
        .split(", ")
        .map((field) => labels[field] ?? field)
        .join(", ")
    );
  }
  if (/^A record with this .+ already exists\.$/.test(message))
    return "Un enregistrement utilise déjà cette valeur.";
  return Object.hasOwn(french, message) ? french[message] : message;
}
