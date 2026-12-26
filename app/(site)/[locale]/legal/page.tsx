import { tx } from "@/config/tx";
import { RETENTION } from "@/server/retention";

export default async function Legal({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = (fa: string, en: string) => tx(locale, fa, en);
  // periods come from the retention job itself, so the notice can never drift from what is deleted
  const fa = (n: number) => n.toLocaleString("fa-IR");
  const span = (days: number) => (days < 60 ? t(`${fa(days)} روز`, `${days} days`) : t(`${fa(Math.round(days / 30.4))} ماه`, `${Math.round(days / 30.4)} months`));
  return (
    <main className="wrap-site section" style={{ maxWidth: 820 }}>
      <h1>{t("اطلاعات حقوقی و حریم خصوصی", "Legal notice & privacy")}</h1>
      <div className="callout warn" style={{ marginBottom: 16 }}>{t("متن نهایی پس از ثبت شرکت و بررسی وکیل هر کشور (بسته کشور) جایگزین می‌شود.", "Final text replaces this after company registration and per-country legal review (country pack).")}</div>
      <div className="card stack">
        <h3>Impressum / Note legali</h3><p className="muted">{t("نام شرکت، نشانی، شماره ثبت، شماره مالیاتی، نماینده قانونی، تماس.", "Company name, address, register number, VAT ID, legal representative, contact.")}</p>
        <h3>{t("حریم خصوصی (GDPR)", "Privacy (GDPR)")}</h3><p className="muted">{t("چه داده‌ای، برای چه، تا کی، پردازشگرهای فرعی (عمومی)، حقوق شما، تماس مسئول حفاظت داده.", "What data, why, how long, sub-processors (generic), your rights, data protection contact.")}</p>
        <h4 style={{ margin: 0 }}>{t("مدت نگهداری داده‌ها", "How long we keep data")}</h4>
        <ul className="muted" style={{ margin: 0 }}>
          <li>{t("ثبت‌نامی که ایمیلش تأیید نشد", "Sign-ups whose email was never confirmed")}: {span(RETENTION.unconfirmedLeadDays)}</li>
          <li>{t("نام و تماس افراد در شرکت‌هایی که با آن‌ها تماس گرفتیم و پاسخ ندادند", "Names and contacts of people at companies we contacted that never replied")}: {span(RETENTION.coldProspectDays)}</li>
          <li>{t("متن گفتگوهای واتس‌اپ و تلفن پیش از قرارداد", "WhatsApp and phone transcripts before a contract")}: {span(RETENTION.inboxDays)}</li>
          <li>{t("ایمیل‌هایی که فرستادیم", "Emails we sent")}: {span(RETENTION.sentNotificationDays)}</li>
          <li>{t("بازدیدکنندگان سایت که نمی‌شناسیمشان", "Site visitors we do not know by name")}: {span(RETENTION.anonymousVisitorDays)} {t("پس از آخرین بازدید", "after the last visit")}</li>
          <li>{t("بازدیدکنندگانی که به یک شرکت یا مشتری وصل شده‌اند", "Visitors linked to a company or customer")}: {span(RETENTION.knownVisitorDays)} {t("پس از آخرین بازدید", "after the last visit")}</li>
          <li>{t("درخواست راه‌حل اختصاصی که به قرارداد نرسید", "Dedicated-solution requests that did not lead to a contract")}: {span(RETENTION.customRequestDays)}</li>
          <li>{t("ابراز علاقه به سرمایه‌گذاری", "Investor interest messages")}: {span(RETENTION.investorInterestDays)}</li>
          <li>{t("قراردادها و فاکتورها: ۱۰ سال (الزام قانونی)", "Contracts and invoices: 10 years (required by law)")}</li>
          <li>{t("حذف زودتر: هر زمان از بخش داده‌ها در حساب خود یا با ایمیل بخواهید (حداکثر ظرف ۳۰ روز)", "Earlier deletion: ask any time from Data in your account or by email (within 30 days)")}</li>
        </ul>
        <h3 id="terms">{t("شرایط خدمات", "Terms of service")}</h3>
        <ul className="muted" style={{ margin: 0 }}>
          <li>{t("فقط برای شرکت‌ها (B2B).", "For businesses only (B2B).")}</li>
          <li>{t("خدمت، نتیجه و قیمت همان است که هنگام سفارش در صفحه خدمت دیدید.", "The service, result and price are those shown on the service page when you order.")}</li>
          <li>{t("پرداخت با انتقال SEPA، پیش از شروع کار؛ هزینه ماهانه هر ماه از پیش.", "Payment by SEPA transfer before work starts; monthly fees each month in advance.")}</li>
          <li>{t("تعداد دورهای اصلاح هر مرحله در صفحه خدمت آمده؛ بیشتر از آن اول قیمت داده می‌شود.", "The rounds of changes per step are shown on the service page; more is quoted first.")}</li>
          <li>{t("خدمات ماهانه با ۳۰ روز اطلاع قبلی لغو می‌شوند.", "Monthly services can be cancelled with 30 days' notice.")}</li>
        </ul>
        <h3 id="dpa">{t("قرارداد پردازش داده (DPA)", "Data processing agreement (DPA)")}</h3>
        <p className="muted">{t("وقتی خدمتی با داده‌های شخصی مشتریان یا کارکنان شما کار می‌کند، ما فقط طبق دستور شما و به‌عنوان پردازشگر (ماده ۲۸ GDPR) آن را پردازش می‌کنیم: داده در اتحادیه اروپا، پردازشگرهای فرعی به‌صورت عمومی فهرست‌شده، تدابیر امنیتی، کمک در درخواست‌های صاحبان داده، و حذف یا بازگرداندن داده در پایان.", "When a service handles personal data of your customers or staff, we process it only on your instructions, as processor (GDPR art. 28): data kept in the EU, sub-processors listed by type, security measures, help with data-subject requests, and deletion or return at the end.")}</p>
        <h3>{t("هوش مصنوعی (AI Act)", "Artificial intelligence (AI Act)")}</h3><p className="muted">{t("کجا با AI صحبت می‌کنید و انسان کجا تصمیم می‌گیرد.", "Where you talk to AI and where a human decides.")}</p>
        <h3>{t("دسترس‌پذیری", "Accessibility")}</h3><p className="muted">{t("هدف ما WCAG 2.2 سطح AA است (قانون دسترس‌پذیری اروپا).", "We target WCAG 2.2 level AA (European Accessibility Act).")}</p>
        <h3>{t("کوکی‌ها", "Cookies")}</h3><p className="muted">{t("فقط با رضایت شما؛ تنظیمات در پایین هر صفحه.", "Only with your consent; settings at the bottom of every page.")}</p>
      </div>
    </main>
  );
}
