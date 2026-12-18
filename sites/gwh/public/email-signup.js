(() => {
  "use strict";

  const COPY = {
    "en-GB": {
      eyebrow: "WEEKLY DEALS",
      title: "Get the best deals from all our sites.",
      description: "About one email a week with discount codes that retailers publish and news from the Gear World sites. No spam.",
      emailLabel: "Email address",
      emailPlaceholder: "Your email address",
      button: "Sign up",
      consent: "I agree to receive Gear World deal emails (about once a week) and for Gear World to see whether I open and click them. I can unsubscribe at any time.",
      sending: "Signing up...",
      success: "Thanks. You're signed up for Gear World deal emails.",
      invalid: "Please enter a valid email address.",
      consentRequired: "Please tick the box to agree to receive Gear World deal emails.",
      error: "We could not complete your registration. Please try again.",
      tooMany: "Too many attempts. Please try again in an hour.",
      waitCheck: "Please wait for the security check to finish, then try again.",
      checkFailed: "The security check did not work. Please reload the page and try again.",
      full: "Sign-ups are full for today. Please try again tomorrow.",
      close: "Close"
    },

    "el-GR": {
      eyebrow: "ΕΒΔΟΜΑΔΙΑΙΕΣ ΠΡΟΣΦΟΡΕΣ",
      title: "Οι καλύτερες προσφορές από όλες τις ιστοσελίδες μας.",
      description: "Περίπου ένα email την εβδομάδα με κωδικούς έκπτωσης που δημοσιεύουν τα καταστήματα και νέα από τις ιστοσελίδες του Gear World. Χωρίς spam.",
      emailLabel: "Διεύθυνση email",
      emailPlaceholder: "Το email σας",
      button: "Εγγραφή",
      consent: "Συμφωνώ να λαμβάνω email προσφορών από το Gear World (περίπου μία φορά την εβδομάδα) και να βλέπει το Gear World αν τα ανοίγω και πατάω τα links τους. Μπορώ να διαγραφώ οποιαδήποτε στιγμή.",
      sending: "Γίνεται εγγραφή...",
      success: "Ευχαριστούμε. Γραφτήκατε στα email προσφορών του Gear World.",
      invalid: "Εισαγάγετε μια έγκυρη διεύθυνση email.",
      consentRequired: "Τσεκάρετε το κουτάκι για να συμφωνήσετε να λαμβάνετε email προσφορών από το Gear World.",
      error: "Η εγγραφή δεν ολοκληρώθηκε. Δοκιμάστε ξανά.",
      tooMany: "Πολλές προσπάθειες. Δοκιμάστε ξανά σε μία ώρα.",
      waitCheck: "Περιμένετε να ολοκληρωθεί ο έλεγχος ασφαλείας και δοκιμάστε ξανά.",
      checkFailed: "Ο έλεγχος ασφαλείας απέτυχε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.",
      full: "Οι εγγραφές για σήμερα συμπληρώθηκαν. Δοκιμάστε ξανά αύριο.",
      close: "Κλείσιμο"
    },

    "de-DE": {
      eyebrow: "WÖCHENTLICHE ANGEBOTE",
      title: "Die besten Angebote von allen unseren Websites.",
      description: "Etwa eine E-Mail pro Woche mit Rabattcodes, die Händler veröffentlichen, und Neuigkeiten von den Gear World Websites. Kein Spam.",
      emailLabel: "E-Mail-Adresse",
      emailPlaceholder: "Ihre E-Mail-Adresse",
      button: "Anmelden",
      consent: "Ich möchte Angebots-E-Mails von Gear World erhalten (etwa einmal pro Woche) und bin einverstanden, dass Gear World sieht, ob ich sie öffne und anklicke. Ich kann mich jederzeit abmelden.",
      sending: "Anmeldung läuft...",
      success: "Vielen Dank. Sie erhalten jetzt die Angebots-E-Mails von Gear World.",
      invalid: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
      consentRequired: "Bitte setzen Sie das Häkchen, um den Angebots-E-Mails von Gear World zuzustimmen.",
      error: "Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.",
      tooMany: "Zu viele Versuche. Bitte versuchen Sie es in einer Stunde erneut.",
      waitCheck: "Bitte warten Sie, bis die Sicherheitsprüfung abgeschlossen ist, und versuchen Sie es dann erneut.",
      checkFailed: "Die Sicherheitsprüfung ist fehlgeschlagen. Bitte laden Sie die Seite neu und versuchen Sie es erneut.",
      full: "Für heute sind keine Anmeldungen mehr möglich. Bitte versuchen Sie es morgen erneut.",
      close: "Schließen"
    },

    "fr-FR": {
      eyebrow: "BONS PLANS DE LA SEMAINE",
      title: "Les meilleures offres de tous nos sites.",
      description: "Environ un e-mail par semaine avec les codes promo publiés par les marchands et les nouveautés des sites Gear World. Pas de spam.",
      emailLabel: "Adresse e-mail",
      emailPlaceholder: "Votre adresse e-mail",
      button: "S'inscrire",
      consent: "J'accepte de recevoir les e-mails d'offres de Gear World (environ une fois par semaine) et que Gear World voie si je les ouvre et clique dessus. Je peux me désinscrire à tout moment.",
      sending: "Inscription...",
      success: "Merci. Vous êtes inscrit aux e-mails d'offres de Gear World.",
      invalid: "Veuillez saisir une adresse e-mail valide.",
      consentRequired: "Cochez la case pour accepter de recevoir les e-mails d'offres de Gear World.",
      error: "L'inscription n'a pas pu être finalisée. Veuillez réessayer.",
      tooMany: "Trop de tentatives. Veuillez réessayer dans une heure.",
      waitCheck: "Veuillez attendre la fin de la vérification de sécurité, puis réessayer.",
      checkFailed: "La vérification de sécurité a échoué. Veuillez recharger la page et réessayer.",
      full: "Les inscriptions sont complètes pour aujourd'hui. Veuillez réessayer demain.",
      close: "Fermer"
    },

    "it-IT": {
      eyebrow: "OFFERTE DELLA SETTIMANA",
      title: "Le migliori offerte da tutti i nostri siti.",
      description: "Circa un'email a settimana con i codici sconto pubblicati dai negozi e le novità dei siti Gear World. Niente spam.",
      emailLabel: "Indirizzo email",
      emailPlaceholder: "Il tuo indirizzo email",
      button: "Iscriviti",
      consent: "Accetto di ricevere le email di offerte di Gear World (circa una volta a settimana) e che Gear World veda se le apro e ci clicco. Posso annullare l'iscrizione in qualsiasi momento.",
      sending: "Iscrizione...",
      success: "Grazie. Sei iscritto alle email di offerte di Gear World.",
      invalid: "Inserisci un indirizzo email valido.",
      consentRequired: "Spunta la casella per accettare di ricevere le email di offerte di Gear World.",
      error: "Non è stato possibile completare l'iscrizione. Riprova.",
      tooMany: "Troppi tentativi. Riprova tra un'ora.",
      waitCheck: "Attendi la fine del controllo di sicurezza, poi riprova.",
      checkFailed: "Il controllo di sicurezza non è riuscito. Ricarica la pagina e riprova.",
      full: "Le iscrizioni di oggi sono esaurite. Riprova domani.",
      close: "Chiudi"
    },

    "es-ES": {
      eyebrow: "OFERTAS SEMANALES",
      title: "Las mejores ofertas de todos nuestros sitios.",
      description: "Aproximadamente un correo a la semana con códigos de descuento que publican las tiendas y novedades de los sitios Gear World. Sin spam.",
      emailLabel: "Correo electrónico",
      emailPlaceholder: "Tu correo electrónico",
      button: "Registrarse",
      consent: "Acepto recibir correos de ofertas de Gear World (aproximadamente una vez por semana) y que Gear World vea si los abro y hago clic en ellos. Puedo darme de baja en cualquier momento.",
      sending: "Registrando...",
      success: "Gracias. Te has suscrito a los correos de ofertas de Gear World.",
      invalid: "Introduce una dirección de correo válida.",
      consentRequired: "Marca la casilla para aceptar recibir correos de ofertas de Gear World.",
      error: "No se pudo completar el registro. Inténtalo de nuevo.",
      tooMany: "Demasiados intentos. Inténtalo de nuevo dentro de una hora.",
      waitCheck: "Espera a que termine la comprobación de seguridad y vuelve a intentarlo.",
      checkFailed: "La comprobación de seguridad ha fallado. Recarga la página e inténtalo de nuevo.",
      full: "Las inscripciones de hoy están completas. Inténtalo de nuevo mañana.",
      close: "Cerrar"
    },

    "pt-PT": {
      eyebrow: "OFERTAS DA SEMANA",
      title: "As melhores ofertas de todos os nossos sites.",
      description: "Cerca de um email por semana com códigos de desconto publicados pelas lojas e novidades dos sites Gear World. Sem spam.",
      emailLabel: "Endereço de email",
      emailPlaceholder: "O seu endereço de email",
      button: "Registar",
      consent: "Aceito receber emails de ofertas do Gear World (cerca de uma vez por semana) e que o Gear World veja se os abro e clico neles. Posso cancelar a subscrição a qualquer momento.",
      sending: "A registar...",
      success: "Obrigado. Subscreveu os emails de ofertas do Gear World.",
      invalid: "Introduza um endereço de email válido.",
      consentRequired: "Assinale a caixa para aceitar receber emails de ofertas do Gear World.",
      error: "Não foi possível concluir o registo. Tente novamente.",
      tooMany: "Demasiadas tentativas. Tente novamente dentro de uma hora.",
      waitCheck: "Aguarde até a verificação de segurança terminar e tente novamente.",
      checkFailed: "A verificação de segurança falhou. Recarregue a página e tente novamente.",
      full: "As inscrições de hoje estão completas. Tente novamente amanhã.",
      close: "Fechar"
    },

    "nl-NL": {
      eyebrow: "WEKELIJKSE AANBIEDINGEN",
      title: "De beste aanbiedingen van al onze websites.",
      description: "Ongeveer één e-mail per week met kortingscodes die winkels publiceren en nieuws van de Gear World-sites. Geen spam.",
      emailLabel: "E-mailadres",
      emailPlaceholder: "Uw e-mailadres",
      button: "Aanmelden",
      consent: "Ik ga akkoord met aanbiedingsmails van Gear World (ongeveer één keer per week) en dat Gear World ziet of ik ze open en erop klik. Ik kan mij op elk moment afmelden.",
      sending: "Aanmelden...",
      success: "Bedankt. U bent aangemeld voor de aanbiedingsmails van Gear World.",
      invalid: "Vul een geldig e-mailadres in.",
      consentRequired: "Vink het vakje aan om akkoord te gaan met de aanbiedingsmails van Gear World.",
      error: "De registratie kon niet worden voltooid. Probeer het opnieuw.",
      tooMany: "Te veel pogingen. Probeer het over een uur opnieuw.",
      waitCheck: "Wacht tot de beveiligingscontrole klaar is en probeer het opnieuw.",
      checkFailed: "De beveiligingscontrole is mislukt. Laad de pagina opnieuw en probeer het nog eens.",
      full: "De aanmeldingen voor vandaag zijn vol. Probeer het morgen opnieuw.",
      close: "Sluiten"
    },

    "sq-AL": {
      eyebrow: "OFERTAT E JAVËS",
      title: "Ofertat më të mira nga të gjitha faqet tona.",
      description: "Rreth një email në javë me kode zbritjeje që publikojnë dyqanet dhe të reja nga faqet e Gear World. Pa spam.",
      emailLabel: "Adresa e emailit",
      emailPlaceholder: "Emaili juaj",
      button: "Regjistrohu",
      consent: "Pranoj të marr email me oferta nga Gear World (rreth një herë në javë) dhe që Gear World të shohë nëse i hap dhe klikoj mbi to. Mund të çregjistrohem në çdo kohë.",
      sending: "Po regjistrohet...",
      success: "Faleminderit. U regjistruat për emailet me oferta të Gear World.",
      invalid: "Vendosni një adresë emaili të vlefshme.",
      consentRequired: "Shënoni kutinë për të pranuar emailet me oferta nga Gear World.",
      error: "Regjistrimi nuk u përfundua. Provoni përsëri.",
      tooMany: "Shumë përpjekje. Provoni përsëri pas një ore.",
      waitCheck: "Prisni që të përfundojë kontrolli i sigurisë dhe provoni përsëri.",
      checkFailed: "Kontrolli i sigurisë dështoi. Ringarkoni faqen dhe provoni përsëri.",
      full: "Regjistrimet për sot janë plotësuar. Provoni përsëri nesër.",
      close: "Mbyll"
    },

    "ro-RO": {
      eyebrow: "OFERTELE SĂPTĂMÂNII",
      title: "Cele mai bune oferte de pe toate site-urile noastre.",
      description: "Aproximativ un email pe săptămână cu coduri de reducere publicate de magazine și noutăți de pe site-urile Gear World. Fără spam.",
      emailLabel: "Adresă de email",
      emailPlaceholder: "Adresa dvs. de email",
      button: "Înscriere",
      consent: "Sunt de acord să primesc emailuri cu oferte Gear World (aproximativ o dată pe săptămână) și ca Gear World să vadă dacă le deschid și dau clic pe ele. Mă pot dezabona în orice moment.",
      sending: "Se înregistrează...",
      success: "Vă mulțumim. V-ați abonat la emailurile cu oferte Gear World.",
      invalid: "Introduceți o adresă de email validă.",
      consentRequired: "Bifați căsuța pentru a accepta emailurile cu oferte Gear World.",
      error: "Înscrierea nu a putut fi finalizată. Încercați din nou.",
      tooMany: "Prea multe încercări. Încercați din nou peste o oră.",
      waitCheck: "Așteptați să se termine verificarea de securitate, apoi încercați din nou.",
      checkFailed: "Verificarea de securitate a eșuat. Reîncărcați pagina și încercați din nou.",
      full: "Înscrierile pentru astăzi s-au încheiat. Încercați din nou mâine.",
      close: "Închide"
    },

    "ru-RU": {
      eyebrow: "ПРЕДЛОЖЕНИЯ НЕДЕЛИ",
      title: "Лучшие предложения со всех наших сайтов.",
      description: "Примерно одно письмо в неделю с промокодами, которые публикуют магазины, и новостями сайтов Gear World. Без спама.",
      emailLabel: "Адрес электронной почты",
      emailPlaceholder: "Ваш адрес электронной почты",
      button: "Подписаться",
      consent: "Я согласен получать письма с предложениями Gear World (примерно раз в неделю) и на то, что Gear World видит, открываю ли я их и перехожу ли по ссылкам. Я могу отписаться в любое время.",
      sending: "Подписка...",
      success: "Спасибо. Вы подписаны на письма с предложениями Gear World.",
      invalid: "Введите действительный адрес электронной почты.",
      consentRequired: "Отметьте флажок, чтобы согласиться получать письма с предложениями Gear World.",
      error: "Не удалось завершить подписку. Попробуйте ещё раз.",
      tooMany: "Слишком много попыток. Попробуйте ещё раз через час.",
      waitCheck: "Дождитесь окончания проверки безопасности и попробуйте ещё раз.",
      checkFailed: "Проверка безопасности не пройдена. Обновите страницу и попробуйте ещё раз.",
      full: "На сегодня запись закрыта. Попробуйте ещё раз завтра.",
      close: "Закрыть"
    },

    "pl-PL": {
      eyebrow: "COTYGODNIOWE OKAZJE",
      title: "Najlepsze okazje ze wszystkich naszych stron.",
      description: "Mniej więcej jeden e-mail w tygodniu z kodami rabatowymi publikowanymi przez sprzedawców i nowościami ze stron Gear World. Bez spamu.",
      emailLabel: "Adres e-mail",
      emailPlaceholder: "Twój adres e-mail",
      button: "Zapisz się",
      consent: "Zgadzam się na otrzymywanie e-maili z okazjami od Gear World (mniej więcej raz w tygodniu) oraz na to, by Gear World widział, czy je otwieram i klikam. Mogę wypisać się w każdej chwili.",
      sending: "Zapisywanie...",
      success: "Dziękujemy. Zapisano cię na e-maile z okazjami od Gear World.",
      invalid: "Wpisz prawidłowy adres e-mail.",
      consentRequired: "Zaznacz pole, aby zgodzić się na otrzymywanie e-maili z okazjami od Gear World.",
      error: "Nie udało się dokończyć zapisu. Spróbuj ponownie.",
      tooMany: "Zbyt wiele prób. Spróbuj ponownie za godzinę.",
      waitCheck: "Poczekaj na zakończenie kontroli bezpieczeństwa i spróbuj ponownie.",
      checkFailed: "Kontrola bezpieczeństwa nie powiodła się. Odśwież stronę i spróbuj ponownie.",
      full: "Limit zapisów na dziś został wyczerpany. Spróbuj ponownie jutro.",
      close: "Zamknij"
    }
  };

  function locale() {
    const selector = document.getElementById("gwhLanguage");
    const value = selector?.value || "en-GB";
    return COPY[value] ? value : "en-GB";
  }

  function copy() {
    return COPY[locale()] || COPY["en-GB"];
  }

  function applyTranslations() {
    const t = copy();

    document.querySelectorAll("[data-email-i18n]").forEach((el) => {
      const key = el.dataset.emailI18n;

      if (t[key]) {
        el.textContent = t[key];
      }
    });

    document.querySelectorAll("[data-email-placeholder]").forEach((el) => {
      const key = el.dataset.emailPlaceholder;

      if (t[key]) {
        el.setAttribute("placeholder", t[key]);
      }
    });
  }

  const form = document.getElementById("gwhEmailForm");
  const email = document.getElementById("gwhEmailInput");
  const consent = document.getElementById("gwhEmailConsent");
  const submit = document.getElementById("gwhEmailSubmit");
  const message = document.getElementById("gwhEmailMessage");

  function setMessage(text, state = "") {
    if (!message) return;

    message.textContent = text;
    message.dataset.state = state;
  }

  // GWH-TURNSTILE (security fixes F02, lessons L07, L106): Cloudflare Turnstile checks that a person fills in the form.
  // It loads only when the visitor starts using the form (nothing is loaded for anyone else). The sitekey (public) comes
  // from the Hub (/api/turnstile); the token goes with the sign-up and the Hub checks it with its secret key.
  const turnstileBox = document.getElementById("gwhEmailTurnstile");
  let turnstileState = "idle"; // idle, loading, ready, failed
  let turnstileWidget = null;

  // The sitekey and Cloudflare's script, asked once for both forms (the box and the small sign-up window, L182).
  let turnstileApi = null;
  function turnstileReady() {
    if (!turnstileApi) {
      turnstileApi = fetch("/api/turnstile", { headers: { Accept: "application/json" } })
        .then((response) => response.json())
        .then((data) => {
          if (!data || !data.ok || !data.sitekey) throw new Error("not_ready");
          return new Promise((resolve, reject) => {
            window.gwhTurnstileReady = () => resolve(data.sitekey);
            const script = document.createElement("script");
            script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=gwhTurnstileReady";
            script.async = true;
            script.defer = true;
            script.onerror = () => reject(new Error("blocked"));
            document.head.appendChild(script);
          });
        });
    }
    return turnstileApi;
  }

  function loadTurnstile() {
    if (turnstileState !== "idle" || !turnstileBox) return;
    turnstileState = "loading";
    turnstileReady()
      .then((sitekey) => {
        if (!window.turnstile) throw new Error("blocked");
        turnstileBox.style.marginTop = "12px";
        turnstileWidget = window.turnstile.render(turnstileBox, {
          sitekey,
          action: "hub-signup",
          size: turnstileBox.clientWidth >= 300 ? "flexible" : "compact"
        });
        turnstileState = "ready";
      })
      .catch(() => {
        turnstileState = "failed";
      });
  }

  function turnstileToken() {
    if (!window.turnstile || turnstileWidget === null) return "";
    return String(window.turnstile.getResponse(turnstileWidget) || "");
  }

  if (form && email && consent && submit) {
    form.addEventListener("focusin", loadTurnstile);
    form.addEventListener("pointerdown", loadTurnstile);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const t = copy();

      if (!email.checkValidity()) {
        setMessage(t.invalid, "error");
        email.focus();
        return;
      }

      if (!consent.checked) {
        setMessage(t.consentRequired, "error");
        consent.focus();
        return;
      }

      const token = turnstileToken();

      if (!token) {
        loadTurnstile();
        setMessage(turnstileState === "failed" ? t.checkFailed : t.waitCheck, "error");
        return;
      }

      const honeypot =
        form.querySelector('input[name="website"]');

      submit.disabled = true;
      submit.textContent = t.sending;
      setMessage("");

      try {
        const response = await fetch("/api/subscribe", {
          method: "POST",
          headers: {
            "content-type": "application/json"
          },
          body: JSON.stringify({
            email: email.value.trim(),
            locale: locale(),
            consent: true,
            consent_version: "2026-11-02",
            source: "hub",
            website: honeypot?.value || "",
            turnstile_token: token
          })
        });

        const data = await response.json();

        if (!response.ok || !data.ok) {
          if (data?.error === "invalid_email") {
            throw new Error("invalid_email");
          }

          if (data?.error === "consent_required") {
            throw new Error("consent_required");
          }

          if (data?.error === "too_many") {
            throw new Error("too_many");
          }

          if (data?.error === "limit_day") {
            throw new Error("limit_day");
          }

          if (data?.error === "turnstile_failed" || data?.error === "turnstile_required") {
            throw new Error("turnstile_failed");
          }

          throw new Error("subscribe_failed");
        }

        form.reset();
        setMessage(t.success, "success");
        // Signed up: the small sign-up window never shows again on this device (L182).
        try { localStorage.setItem(POPUP_DONE, "1"); } catch (_) { /* private mode */ }

        window.dispatchEvent(
          new CustomEvent(
            "gwh:email_signup_success",
            {
              detail: {
                locale: locale()
              }
            }
          )
        );

      } catch (error) {
        if (error.message === "invalid_email") {
          setMessage(t.invalid, "error");
        }
        else if (error.message === "consent_required") {
          setMessage(t.consentRequired, "error");
        }
        else if (error.message === "too_many") {
          setMessage(t.tooMany, "error");
        }
        else if (error.message === "limit_day") {
          setMessage(t.full, "error");
        }
        else if (error.message === "turnstile_failed") {
          setMessage(t.checkFailed, "error");
        }
        else {
          setMessage(t.error, "error");
        }
      }
      finally {
        submit.disabled = false;
        submit.textContent = copy().button;
        // A token can be used only once: a new check for the next try.
        if (window.turnstile && turnstileWidget !== null) {
          try { window.turnstile.reset(turnstileWidget); } catch (_) { /* ignore */ }
        }
      }
    });
  }

  window.addEventListener(
    "gwh-language-change",
    () => setTimeout(applyTranslations, 0)
  );

  const languageSelector =
    document.getElementById("gwhLanguage");

  if (languageSelector) {
    languageSelector.addEventListener(
      "change",
      () => setTimeout(applyTranslations, 0)
    );
  }

  // ---------------- GWH-POPUP: the small sign-up window (lessons L182) ----------------
  // The weekly email of the box above (same /api/subscribe, the box's own title and consent text and version, same
  // Turnstile check; not "prices we've checked", which L107 took out of the Hub's box), offered
  // once in a small box at the bottom of the screen of the home page. Made only by this script after the page has
  // loaded (search engines never see it), and only: after the visitor has answered the cookie banner; after 30 seconds or
  // half-way down the page, whichever comes first; at most once a month (only the date is kept, gwh_popup_date); never
  // after a sign-up (gwh_popup_done); never while the box above is on the screen. No backdrop, no focus trap: × and Esc.
  const POPUP_DATE = "gwh_popup_date";
  const POPUP_DONE = "gwh_popup_done";
  const POPUP_DAYS = 30;
  const POPUP_SECONDS = 30;

  function setupPopup() {
    const section = document.getElementById("newsletter");
    if (!section || !form || !window.fetch) return;
    let stored = "";
    try {
      localStorage.setItem("gwh_probe", "1");
      localStorage.removeItem("gwh_probe");
      if (localStorage.getItem(POPUP_DONE) === "1") return;
      stored = localStorage.getItem(POPUP_DATE) || "";
    } catch (_) { return; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(stored) && Date.now() - Date.parse(stored + "T00:00:00Z") < POPUP_DAYS * 86400000) return;
    let sectionSeen = false;
    let due = false;
    let shown = false;
    let retry = null;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => { sectionSeen = e.isIntersecting; });
        if (due && !sectionSeen) tryShow();
      }).observe(section);
    }
    function cookiesAnswered() {
      const banner = document.getElementById("gwhAnalyticsConsent");
      if (banner && !banner.hidden) return false;
      let choice = "";
      try { choice = localStorage.getItem("gwh_cookie_consent") || ""; } catch (_) { choice = ""; }
      return !banner || choice === "granted" || choice === "denied";
    }
    function tryShow() {
      if (shown || !due) return;
      if (!cookiesAnswered() || sectionSeen) {
        if (!retry) retry = setTimeout(() => { retry = null; tryShow(); }, 2000);
        return;
      }
      show();
    }
    function start() { if (!due) { due = true; tryShow(); } }
    setTimeout(start, POPUP_SECONDS * 1000);
    function onScroll() {
      const doc = document.documentElement;
      const y = window.pageYOffset || doc.scrollTop || 0;
      if (y > 0 && y + window.innerHeight >= doc.scrollHeight / 2) { window.removeEventListener("scroll", onScroll); start(); }
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    function el(tag, cls, text) {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text) n.textContent = text;
      return n;
    }
    function show() {
      shown = true;
      try { localStorage.setItem(POPUP_DATE, new Date().toISOString().slice(0, 10)); } catch (_) { /* private mode */ }
      const t = copy();
      const box = el("section", "gwh-pop");
      // A labelled region (a landmark), not a dialog: it never takes the focus.
      box.setAttribute("role", "region");
      box.setAttribute("aria-labelledby", "gwhPopText");
      const close = el("button", "gwh-pop-close");
      close.type = "button";
      close.setAttribute("aria-label", t.close);
      const x = el("span", "", "×");
      x.setAttribute("aria-hidden", "true");
      close.appendChild(x);
      const text = el("p", "gwh-pop-text", t.title);
      text.id = "gwhPopText";
      const popForm = el("form", "gwh-pop-form");
      const label = el("label", "gwh-pop-hidden", t.emailLabel);
      label.setAttribute("for", "gwhPopEmail");
      const input = el("input");
      input.id = "gwhPopEmail";
      input.type = "email";
      input.name = "email";
      input.required = true;
      input.maxLength = 254;
      input.autocomplete = "email";
      input.placeholder = t.emailPlaceholder;
      const send = el("button", "gwh-pop-send", t.button);
      send.type = "submit";
      const agree = el("label", "gwh-pop-consent");
      const tick = el("input");
      tick.type = "checkbox";
      tick.name = "consent";
      tick.required = true;
      agree.appendChild(tick);
      agree.appendChild(el("span", "", t.consent));
      const check = el("div", "gwh-pop-turnstile");
      const note = el("p", "gwh-pop-status");
      note.setAttribute("role", "status");
      note.setAttribute("aria-live", "polite");
      note.hidden = true;
      popForm.appendChild(label);
      popForm.appendChild(input);
      popForm.appendChild(send);
      popForm.appendChild(agree);
      popForm.appendChild(check);
      box.appendChild(close);
      box.appendChild(text);
      box.appendChild(popForm);
      box.appendChild(note);
      document.body.appendChild(box);
      const say = (s) => {
        note.textContent = s;
        note.hidden = false;
        try { note.scrollIntoView({ block: "nearest" }); } catch (_) { /* old browser */ }
      };
      let state = "idle";
      let widget = null;
      function load() {
        if (state !== "idle") return;
        state = "loading";
        turnstileReady()
          .then((sitekey) => {
            if (!window.turnstile) throw new Error("blocked");
            widget = window.turnstile.render(check, { sitekey, action: "hub-signup", size: "flexible", appearance: "interaction-only", callback: () => { note.hidden = true; } });
            state = "ready";
          })
          .catch(() => { state = "failed"; });
      }
      popForm.addEventListener("focusin", load);
      popForm.addEventListener("pointerdown", load);
      function hide() {
        document.removeEventListener("keydown", onKey);
        if (box.parentNode) box.parentNode.removeChild(box);
      }
      function onKey(ev) { if (ev.key === "Escape" || ev.key === "Esc") hide(); }
      close.addEventListener("click", hide);
      document.addEventListener("keydown", onKey);
      popForm.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const c = copy();
        const token = window.turnstile && widget !== null ? String(window.turnstile.getResponse(widget) || "") : "";
        if (!token) { load(); say(state === "failed" ? c.checkFailed : c.waitCheck); return; }
        send.disabled = true;
        try {
          const response = await fetch("/api/subscribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email: input.value.trim(), locale: locale(), consent: tick.checked, consent_version: "2026-11-02", source: "hub", form: "popup", website: "", turnstile_token: token })
          });
          const data = await response.json();
          if (response.ok && data && data.ok) {
            say(c.success);
            popForm.hidden = true;
            try { localStorage.setItem(POPUP_DONE, "1"); } catch (_) { /* private mode */ }
            return;
          }
          const e = data && data.error;
          say(e === "invalid_email" ? c.invalid : e === "consent_required" ? c.consentRequired : e === "too_many" ? c.tooMany : e === "limit_day" ? c.full
            : (e === "turnstile_failed" || e === "turnstile_required") ? c.checkFailed : c.error);
        } catch (_) {
          say(c.error);
        } finally {
          send.disabled = false;
          if (window.turnstile && widget !== null) { try { window.turnstile.reset(widget); } catch (_) { /* ignore */ } }
        }
      });
    }
  }

  setupPopup();

  applyTranslations();

})();