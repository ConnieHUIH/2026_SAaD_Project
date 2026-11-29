// QR Code 裡的網址開頭。電腦用區網 IP 開前端時就會自動正確
export const getPublicOrigin = () =>
  import.meta.env.VITE_PUBLIC_ORIGIN || window.location.origin