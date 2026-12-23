// 연락처: 전화는 대표번호, 문자는 휴대폰(문자 수신 가능 번호)으로 분리
export const mainPhone = "02-6425-8090";
export const mobilePhone = "010-6546-5997";

const digits = (value: string) => value.replace(/\D/g, "");

export const telHref = `tel:${digits(mainPhone)}`;
export const smsNumber = digits(
  process.env.NEXT_PUBLIC_CONTACT_PHONE ?? mobilePhone,
);
export const smsHref = (body?: string) =>
  body
    ? `sms:${smsNumber}?body=${encodeURIComponent(body)}`
    : `sms:${smsNumber}`;
