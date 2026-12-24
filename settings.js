// HANANA VISION — the settings the team can change without a developer.
//
// How to edit on GitHub: open this file, click the pencil, change the text between the quotes,
// then click "Commit changes". The site is tested and published again in about a minute.
// If something is mistyped, the tests fail and the current site simply stays online.
// Everything in this file is public: never write a password here.
const SETTINGS = {
  // WhatsApp number: digits only, with the country code, for example '23560000000'.
  // While empty, the WhatsApp buttons lead to the contact page instead.
  whatsapp: '23565290537',

  // Formspree form id: the part after formspree.io/f/
  // While empty, the forms open the visitor's email application instead.
  formId: '',

  // Full addresses, for example 'https://www.facebook.com/...'. Empty ones are not shown.
  social: { facebook: '', linkedin: '', tiktok: '' },

  // Names shown in the scrolling band on the home page.
  partners: ['CodeXtreme', 'ChadNova'],

  // Training courses.
  //   published : true to show the course, false to hide it
  //   price     : in FCFA, digits only, for example 50000. 0 shows "Prix à confirmer".
  //   duration  : in the three languages. Empty shows "Durée à confirmer".
  //   sessions  : start dates as 'YEAR-MONTH-DAY', for example ['2027-02-15', '2027-04-05']
  courses: {
    web: {
      published: true,
      price: 0,
      duration: { fr: '', en: '', ar: '' },
      sessions: [],
    },
    'social-media': {
      published: true,
      price: 0,
      duration: { fr: '', en: '', ar: '' },
      sessions: [],
    },
    english: {
      published: true,
      price: 0,
      duration: { fr: '', en: '', ar: '' },
      sessions: [],
    },
    mikrotik: {
      published: true,
      price: 0,
      duration: { fr: '', en: '', ar: '' },
      sessions: [],
    },
  },
};
