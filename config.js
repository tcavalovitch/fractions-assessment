/* Teacher settings for the Fractions worksheet and the Teacher Dashboard.
   No passwords or keys go in this file: this repository is public. */
window.ASSESSMENT_CONFIG = {
  // The PRIVATE repository where turn-ins are saved (one Issue per turn-in).
  answersRepo: 'tcavalovitch/fractions-assessment-answers',

  // Your classes. Each one gets its own student link (Class links in the dashboard),
  // and students type a number from 1 to "size". You can change the names, for example 'Morning class'.
  classes: [
    { id: 1, name: 'Class 1', size: 21 },
    { id: 2, name: 'Class 2', size: 21 }
  ],

  // true  = students can click "Calculate automatic score" before turning in (your original setup).
  //         The dashboard shows how many times each student checked, and whether their score went up.
  // false = the score button is hidden. Students just turn in.
  showScoreBeforeSubmit: true
};
