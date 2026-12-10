import type { Language } from './types';

export interface TranslationStrings {
  brandName: string;
  studentPortal: string;
  adminPanel: string;
  registerTitle: string;
  registerSubtitle: string;
  programDetails: string;
  dateLabel: string;
  venueLabel: string;
  registrationClosedTitle: string;
  registrationClosedDesc: string;
  fieldName: string;
  fieldNamePlaceholder: string;
  fieldPhone: string;
  fieldPhonePlaceholder: string;
  fieldClass: string;
  fieldClassPlaceholder: string;
  fieldInstitution: string;
  fieldInstitutionPlaceholder: string;
  fieldPlace: string;
  fieldPlacePlaceholder: string;
  submitRegistration: string;
  submitting: string;
  duplicateError: string;
  validationPhone: string;
  validationRequired: string;
  genericError: string;
  ticketConfirmedTitle: string;
  ticketConfirmedSubtitle: string;
  ticketNumberLabel: string;
  downloadTicketBtn: string;
  downloadingTicket: string;
  registerAnotherBtn: string;
  entryPassHeading: string;
  scanAtGateNote: string;
  keepTicketSafeNote: string;
  privacyNote: string;

  // Admin Login / Setup
  adminLoginTitle: string;
  adminLoginSubtitle: string;
  adminSetupTitle: string;
  adminSetupSubtitle: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  loginBtn: string;
  setupBtn: string;
  signingIn: string;
  settingUp: string;
  passwordMismatch: string;
  passwordTooShort: string;
  usernameInvalid: string;
  backToStudentPage: string;
  logoutBtn: string;

  // Admin Tabs
  tabRegistrations: string;
  tabCheckIn: string;
  tabSharedAccess: string;
  tabPosterQr: string;
  tabSettings: string;

  // Shared Access (Email)
  googleSignInBtn: string;
  googleSigningIn: string;
  googleLoginSubtitle: string;
  googleAccessDeniedTitle: string;
  googleAccessDeniedDesc: string;
  switchGoogleAccountBtn: string;
  orUsePasswordToggle: string;
  hidePasswordToggle: string;
  sharedAccessTitle: string;
  sharedAccessSubtitle: string;
  addEmailLabel: string;
  addEmailPlaceholder: string;
  invalidEmailError: string;
  duplicateEmailError: string;
  addUsernameLabel: string;
  addUsernamePlaceholder: string;
  addPasswordLabel: string;
  addPasswordPlaceholder: string;
  collaboratorNameLabel: string;
  collaboratorNamePlaceholder: string;
  accessRoleLabel: string;
  roleFullAdmin: string;
  roleFullAdminDesc: string;
  roleScanner: string;
  roleScannerDesc: string;
  addAccessBtn: string;
  addingAccess: string;
  ownerBadgeLabel: string;
  sharedUsersHeading: string;
  noSharedUsers: string;
  duplicateUsernameError: string;
  accessAddedMsg: string;
  revokeAccessBtn: string;
  adminShareLinkLabel: string;

  // Admin Metrics & Table
  metricTotal: string;
  metricAttended: string;
  metricPending: string;
  metricRate: string;
  searchPlaceholder: string;
  filterAll: string;
  filterAttended: string;
  filterPending: string;
  exportCsvBtn: string;
  exportPdfBtn: string;
  refreshBtn: string;
  noRegistrationsTitle: string;
  noRegistrationsDesc: string;
  noSearchResults: string;
  statusAttended: string;
  statusPending: string;
  colTicket: string;
  colStudent: string;
  colClassSchool: string;
  colPlace: string;
  colStatus: string;
  colActions: string;
  manualCheckInAction: string;
  deleteAction: string;
  confirmDelete: string;

  // Scanner
  scannerTitle: string;
  scannerSubtitle: string;
  startCameraBtn: string;
  stopCameraBtn: string;
  scanNextBtn: string;
  manualEntryLabel: string;
  manualEntryPlaceholder: string;
  verifyTicketBtn: string;
  cameraPermissionHint: string;
  resultCheckedIn: string;
  resultCheckedInDesc: string;
  resultAlreadyCheckedIn: string;
  resultCheckedInAt: string;
  resultInvalidTicket: string;
  resultInvalidDesc: string;

  // Poster QR
  posterQrTitle: string;
  posterQrSubtitle: string;
  studentLinkLabel: string;
  copyLinkBtn: string;
  copiedBtn: string;
  downloadPosterCardBtn: string;
  downloadQrOnlyBtn: string;
  scanToRegisterLabel: string;

  // Program Settings
  settingsTitle: string;
  settingsSubtitle: string;
  programNameEnLabel: string;
  programNameMlLabel: string;
  programDateLabel: string;
  programDateMlLabel: string;
  programVenueEnLabel: string;
  programVenueMlLabel: string;
  defaultLangLabel: string;
  registrationOpenLabel: string;
  saveSettingsBtn: string;
  savingSettings: string;
  settingsSavedMsg: string;
  coverImageLabel: string;
  coverImageHint: string;
  uploadCoverBtn: string;
  changeCoverBtn: string;
  uploadingCover: string;
  resetCoverBtn: string;
  coverUpdatedMsg: string;
  coverResetMsg: string;
  coverTooLargeError: string;
  coverInvalidTypeError: string;
  coverUsingDefault: string;
  coverUsingCustom: string;

  // PWA Install & Offline
  pwaInstallBtn: string;
  pwaIosGuideTitle: string;
  pwaIosGuideSubtitle: string;
  pwaIosStep1: string;
  pwaIosStep2: string;
  pwaCloseBtn: string;
  pwaOfflineBanner: string;
}

export const translations: Record<Language, TranslationStrings> = {
  en: {
    brandName: 'PassEntry',
    studentPortal: 'Registration',
    adminPanel: 'Admin',
    registerTitle: 'Student Registration',
    registerSubtitle: 'Fill in your details below to receive your unique QR entry ticket immediately.',
    programDetails: 'Program Details',
    dateLabel: 'Date & Time',
    venueLabel: 'Venue',
    registrationClosedTitle: 'Registration Closed',
    registrationClosedDesc: 'Online registration for this program is currently paused by the organizer.',
    fieldName: 'Full Name',
    fieldNamePlaceholder: 'Enter student full name',
    fieldPhone: 'Phone Number',
    fieldPhonePlaceholder: '10-digit mobile number',
    fieldClass: 'Age',
    fieldClassPlaceholder: 'Enter age',
    fieldInstitution: 'Institute',
    fieldInstitutionPlaceholder: 'Enter institute name',
    fieldPlace: 'Unit',
    fieldPlacePlaceholder: 'Select unit',
    submitRegistration: 'Register & Get QR Ticket',
    submitting: 'Generating Ticket...',
    duplicateError: 'This name and phone number are already registered for this program.',
    validationPhone: 'Please enter a valid 10-digit phone number.',
    validationRequired: 'Please fill in all required fields.',
    genericError: 'Something went wrong. Please try again.',
    ticketConfirmedTitle: 'Registration Confirmed',
    ticketConfirmedSubtitle: 'Save your ticket image now and show this QR code at the check-in desk.',
    ticketNumberLabel: 'Ticket Number',
    downloadTicketBtn: 'Download Ticket Image',
    downloadingTicket: 'Preparing Image...',
    registerAnotherBtn: 'Register Another Student',
    entryPassHeading: 'Official Entry Ticket',
    scanAtGateNote: 'Present this QR code at the venue entrance for attendance check-in.',
    keepTicketSafeNote: 'Each ticket can only be checked in once.',
    privacyNote: 'Student registration details are private and visible only to the program admin.',

    adminLoginTitle: 'Admin Sign In',
    adminLoginSubtitle: 'Enter your username and password to manage registrations and scan QR tickets.',
    adminSetupTitle: 'Create Admin Account',
    adminSetupSubtitle: 'Set the primary admin username and password that protects student data and check-in.',
    usernameLabel: 'Username',
    usernamePlaceholder: 'e.g. admin',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter password',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Re-enter password',
    loginBtn: 'Sign In',
    setupBtn: 'Create Admin Account',
    signingIn: 'Verifying...',
    settingUp: 'Securing Account...',
    passwordMismatch: 'Passwords do not match.',
    passwordTooShort: 'Password must be at least 6 characters.',
    usernameInvalid: 'Username must be 3–40 characters (letters, numbers, ., _, - only).',
    backToStudentPage: 'Student Registration Page',
    logoutBtn: 'Sign Out',

    tabRegistrations: 'Registrations',
    tabCheckIn: 'Check-In',
    tabSharedAccess: 'Shared Access',
    tabPosterQr: 'Poster QR',
    tabSettings: 'Program',

    googleSignInBtn: 'Sign in with Google',
    googleSigningIn: 'Signing in with Google...',
    googleLoginSubtitle: 'Sign in with your authorized Google email address to view registrations, manage cover settings, and scan QR tickets.',
    googleAccessDeniedTitle: 'Email Not Authorized',
    googleAccessDeniedDesc: 'Ask the program organizer to add this email address under Shared Access, then try signing in again.',
    switchGoogleAccountBtn: 'Try Another Google Account',
    orUsePasswordToggle: 'Or sign in with username & password',
    hidePasswordToggle: 'Hide username & password login',
    sharedAccessTitle: 'Shared Access (Email)',
    sharedAccessSubtitle: 'Add Google email addresses for co-organizers or gate volunteers. They can sign in directly with Google on their own phone—no password needed.',
    addEmailLabel: 'Email Address',
    addEmailPlaceholder: 'e.g. volunteer@gmail.com',
    invalidEmailError: 'Please enter a valid email address.',
    duplicateEmailError: 'This email already has access.',
    addUsernameLabel: 'Username',
    addUsernamePlaceholder: 'e.g. volunteer1',
    addPasswordLabel: 'Password',
    addPasswordPlaceholder: 'Minimum 6 characters',
    collaboratorNameLabel: 'Name / Note (Optional)',
    collaboratorNamePlaceholder: 'e.g. Gate Volunteer, Secretary',
    accessRoleLabel: 'Permission Level',
    roleFullAdmin: 'Full Admin',
    roleFullAdminDesc: 'Manage registrations, scan tickets, edit program details, and add/remove shared emails.',
    roleScanner: 'Check-In Staff',
    roleScannerDesc: 'View registration list and scan student QR tickets to mark attendance.',
    addAccessBtn: 'Grant Email Access',
    addingAccess: 'Adding...',
    ownerBadgeLabel: 'Primary Owner',
    sharedUsersHeading: 'Authorized Emails',
    noSharedUsers: 'No shared emails added yet. Enter a Google email address above to share access.',
    duplicateUsernameError: 'That username is already in use.',
    accessAddedMsg: 'Email added. Share the Admin link below so they can sign in with Google.',
    revokeAccessBtn: 'Remove',
    adminShareLinkLabel: 'Admin Panel Sign-In Link',

    metricTotal: 'Total Registered',
    metricAttended: 'Attended',
    metricPending: 'Pending',
    metricRate: 'Attendance',
    searchPlaceholder: 'Search name, phone, ticket, institute, unit...',
    filterAll: 'All',
    filterAttended: 'Attended',
    filterPending: 'Pending',
    exportCsvBtn: 'Export CSV',
    exportPdfBtn: 'Download PDF',
    refreshBtn: 'Refresh',
    noRegistrationsTitle: 'No registrations yet',
    noRegistrationsDesc: 'Share the Registration QR code on your poster so students can sign up.',
    noSearchResults: 'No students match your search or filter.',
    statusAttended: 'Attended',
    statusPending: 'Registered',
    colTicket: 'Ticket',
    colStudent: 'Student',
    colClassSchool: 'Age & Institute',
    colPlace: 'Unit',
    colStatus: 'Status',
    colActions: 'Action',
    manualCheckInAction: 'Check In',
    deleteAction: 'Remove',
    confirmDelete: 'Remove this registration permanently?',

    scannerTitle: 'QR Ticket Check-In',
    scannerSubtitle: 'Point the camera at a student QR ticket to verify and mark attendance.',
    startCameraBtn: 'Start Camera Scanner',
    stopCameraBtn: 'Stop Camera',
    scanNextBtn: 'Scan Next Ticket',
    manualEntryLabel: 'Or verify by Ticket Number',
    manualEntryPlaceholder: 'e.g. PE-1001',
    verifyTicketBtn: 'Verify',
    cameraPermissionHint: 'Allow camera access when prompted. Works best with the rear camera on mobile.',
    resultCheckedIn: 'Check-In Successful',
    resultCheckedInDesc: 'Attendance has been marked.',
    resultAlreadyCheckedIn: 'Already Checked In',
    resultCheckedInAt: 'Checked in at',
    resultInvalidTicket: 'Invalid Ticket',
    resultInvalidDesc: 'This QR code or ticket number is not recognized in the registration list.',

    posterQrTitle: 'Poster Registration QR',
    posterQrSubtitle: 'Download this QR code to print on program posters or share on WhatsApp.',
    studentLinkLabel: 'Student Registration Link',
    copyLinkBtn: 'Copy Link',
    copiedBtn: 'Copied',
    downloadPosterCardBtn: 'Download Poster QR Card',
    downloadQrOnlyBtn: 'Download QR Only (PNG)',
    scanToRegisterLabel: 'Scan to Register',

    settingsTitle: 'Program Settings',
    settingsSubtitle: 'Update the program title, date, venue, and default language shown on student tickets and poster QR.',
    programNameEnLabel: 'Program Name (English)',
    programNameMlLabel: 'Program Name (Malayalam)',
    programDateLabel: 'Date & Time (English)',
    programDateMlLabel: 'Date & Time (Malayalam)',
    programVenueEnLabel: 'Venue (English)',
    programVenueMlLabel: 'Venue (Malayalam)',
    defaultLangLabel: 'Default Student Page Language',
    registrationOpenLabel: 'Accept New Registrations',
    saveSettingsBtn: 'Save Changes',
    savingSettings: 'Saving...',
    settingsSavedMsg: 'Program details updated successfully.',
    coverImageLabel: 'Registration Page Cover Image',
    coverImageHint: 'Upload a poster or event banner (JPG, PNG, or WebP, max 5 MB) shown on the student registration page.',
    uploadCoverBtn: 'Upload Cover Image',
    changeCoverBtn: 'Change Cover Image',
    uploadingCover: 'Uploading...',
    resetCoverBtn: 'Reset to Default',
    coverUpdatedMsg: 'Registration page cover image updated.',
    coverResetMsg: 'Cover image reset to default.',
    coverTooLargeError: 'Image is too large. Please choose a file under 5 MB.',
    coverInvalidTypeError: 'Please select a JPG, PNG, or WebP image file.',
    coverUsingDefault: 'Default cover active',
    coverUsingCustom: 'Custom cover active',

    pwaInstallBtn: 'Install App',
    pwaIosGuideTitle: 'Add to Home Screen',
    pwaIosGuideSubtitle: "Venniyur Mahallu — Muta'allim Sammelanam",
    pwaIosStep1: 'Tap the Share button in the Safari browser bar.',
    pwaIosStep2: 'Scroll down and tap Add to Home Screen, then tap Add.',
    pwaCloseBtn: 'Got it',
    pwaOfflineBanner: 'You are offline. Reconnect to submit registrations or sync check-ins.',
  },
  ml: {
    brandName: 'PassEntry',
    studentPortal: 'രജിസ്ട്രേഷൻ',
    adminPanel: 'അഡ്മിൻ',
    registerTitle: 'വിദ്യാർത്ഥി രജിസ്ട്രേഷൻ',
    registerSubtitle: 'താഴെ വിവരങ്ങൾ പൂരിപ്പിച്ച് നിങ്ങളുടെ ക്യു.ആർ (QR) എൻട്രി ടിക്കറ്റ് ഉടൻ നേടൂ.',
    programDetails: 'പ്രോഗ്രാം വിവരങ്ങൾ',
    dateLabel: 'തീയതി & സമയം',
    venueLabel: 'സ്ഥലം',
    registrationClosedTitle: 'രജിസ്ട്രേഷൻ അവസാനിച്ചു',
    registrationClosedDesc: 'ഈ പ്രോഗ്രാമിന്റെ ഓൺലൈൻ രജിസ്ട്രേഷൻ ഇപ്പോൾ നിർത്തിവെച്ചിരിക്കുകയാണ്.',
    fieldName: 'പേര്',
    fieldNamePlaceholder: 'വിദ്യാർത്ഥിയുടെ പൂർണ്ണ പേര് നൽകുക',
    fieldPhone: 'ഫോൺ നമ്പർ',
    fieldPhonePlaceholder: '10 അക്ക മൊബൈൽ നമ്പർ',
    fieldClass: 'വയസ്സ്',
    fieldClassPlaceholder: 'വയസ്സ് നൽകുക',
    fieldInstitution: 'ഇൻസ്റ്റിറ്റ്യൂട്ട്',
    fieldInstitutionPlaceholder: 'ഇൻസ്റ്റിറ്റ്യൂട്ടിന്റെ പേര് നൽകുക',
    fieldPlace: 'യൂണിറ്റ്',
    fieldPlacePlaceholder: 'യൂണിറ്റ് തിരഞ്ഞെടുക്കുക',
    submitRegistration: 'രജിസ്റ്റർ ചെയ്ത് ടിക്കറ്റ് നേടുക',
    submitting: 'ടിക്കറ്റ് തയ്യാറാക്കുന്നു...',
    duplicateError: 'ഈ പേരും ഫോൺ നമ്പറും ഇതിനകം രജിസ്റ്റർ ചെയ്തിട്ടുണ്ട്.',
    validationPhone: 'ദയവായി ശരിയായ 10 അക്ക ഫോൺ നമ്പർ നൽകുക.',
    validationRequired: 'എല്ലാ വിവരങ്ങളും കൃത്യമായി പൂരിപ്പിക്കുക.',
    genericError: 'ഒരു പിശക് സംഭവിച്ചു. ദയവായി വീണ്ടും ശ്രമിക്കുക.',
    ticketConfirmedTitle: 'രജിസ്ട്രേഷൻ വിജയിച്ചു',
    ticketConfirmedSubtitle: 'ടിക്കറ്റ് ഇമേജ് ഡൗൺലോഡ് ചെയ്ത് സൂക്ഷിക്കുക. പ്രോഗ്രാം ഹാളിൽ ഈ QR കാണിക്കുക.',
    ticketNumberLabel: 'ടിക്കറ്റ് നമ്പർ',
    downloadTicketBtn: 'ടിക്കറ്റ് ഇമേജ് ഡൗൺലോഡ്',
    downloadingTicket: 'ഇമേജ് തയ്യാറാക്കുന്നു...',
    registerAnotherBtn: 'മറ്റൊരു വിദ്യാർത്ഥിയെ രജിസ്റ്റർ ചെയ്യുക',
    entryPassHeading: 'ഔദ്യോഗിക എൻട്രി ടിക്കറ്റ്',
    scanAtGateNote: 'പ്രവേശന കവാടത്തിൽ ഹാജർ രേഖപ്പെടുത്താൻ ഈ QR കോഡ് കാണിക്കുക.',
    keepTicketSafeNote: 'ഓരോ ടിക്കറ്റും ഒരു തവണ മാത്രമേ ചെക്ക്-ഇൻ ചെയ്യാൻ കഴിയൂ.',
    privacyNote: 'വിദ്യാർത്ഥികളുടെ വിവരങ്ങൾ അഡ്മിന് മാത്രമേ കാണാൻ സാധിക്കൂ.',

    adminLoginTitle: 'അഡ്മിൻ ലോഗിൻ',
    adminLoginSubtitle: 'രജിസ്ട്രേഷനുകൾ കാണാനും ടിക്കറ്റ് സ്കാൻ ചെയ്യാനും യൂസർനെയിമും പാസ്‌വേഡും നൽകുക.',
    adminSetupTitle: 'അഡ്മിൻ അക്കൗണ്ട് സെറ്റ് ചെയ്യുക',
    adminSetupSubtitle: 'വിദ്യാർത്ഥികളുടെ വിവരങ്ങളും ചെക്ക്-ഇൻ സ്കാനറും സുരക്ഷിതമാക്കാൻ യൂസർനെയിമും പാസ്‌വേഡും നൽകുക.',
    usernameLabel: 'യൂസർനെയിം (Username)',
    usernamePlaceholder: 'ഉദാ: admin',
    passwordLabel: 'പാസ്‌വേഡ് (Password)',
    passwordPlaceholder: 'പാസ്‌വേഡ് നൽകുക',
    confirmPasswordLabel: 'പാസ്‌വേഡ് ഉറപ്പിക്കുക',
    confirmPasswordPlaceholder: 'പാസ്‌വേഡ് വീണ്ടും നൽകുക',
    loginBtn: 'ലോഗിൻ ചെയ്യുക',
    setupBtn: 'അക്കൗണ്ട് സേവ് ചെയ്യുക',
    signingIn: 'പരിശോധിക്കുന്നു...',
    settingUp: 'സേവ് ചെയ്യുന്നു...',
    passwordMismatch: 'പാസ്‌വേഡുകൾ പൊരുത്തപ്പെടുന്നില്ല.',
    passwordTooShort: 'പാസ്‌വേഡിന് കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ വേണം.',
    usernameInvalid: 'യൂസർനെയിമിൽ 3–40 അക്ഷരങ്ങളോ അക്കങ്ങളോ (., _, -) മാത്രമേ പാടുള്ളൂ.',
    backToStudentPage: 'രജിസ്ട്രേഷൻ പേജിലേക്ക്',
    logoutBtn: 'ലോഗ് ഔട്ട്',

    tabRegistrations: 'ലിസ്റ്റ്',
    tabCheckIn: 'ചെക്ക്-ഇൻ',
    tabSharedAccess: 'ആക്സസ്',
    tabPosterQr: 'പോസ്റ്റർ QR',
    tabSettings: 'സെറ്റിംഗ്സ്',

    googleSignInBtn: 'Google (Email) വഴി ലോഗിൻ ചെയ്യുക',
    googleSigningIn: 'Google വഴി പരിശോധിക്കുന്നു...',
    googleLoginSubtitle: 'രജിസ്ട്രേഷനുകൾ കാണാനും QR ടിക്കറ്റ് സ്കാൻ ചെയ്യാനും അനുമതിയുള്ള Google ഇമെയിൽ വഴി ലോഗിൻ ചെയ്യുക.',
    googleAccessDeniedTitle: 'ഈ ഇമെയിലിന് അനുമതിയില്ല',
    googleAccessDeniedDesc: 'ഷെയർഡ് ആക്സസിൽ ഈ ഇമെയിൽ ചേർക്കാൻ പ്രധാന അഡ്മിനോട് ആവശ്യപ്പെടുക, തുടർന്ന് വീണ്ടും ലോഗിൻ ചെയ്യുക.',
    switchGoogleAccountBtn: 'മറ്റൊരു Google അക്കൗണ്ട് തിരഞ്ഞെടുക്കുക',
    orUsePasswordToggle: 'അല്ലെങ്കിൽ യൂസർനെയിം & പാസ്‌വേഡ് ഉപയോഗിക്കുക',
    hidePasswordToggle: 'യൂസർനെയിം & പാസ്‌വേഡ് മറയ്ക്കുക',
    sharedAccessTitle: 'ഷെയർഡ് ആക്സസ് (ഇമെയിൽ വഴി)',
    sharedAccessSubtitle: 'മറ്റ് ഭാരവാഹികളുടെയോ വളണ്ടിയർമാരുടെയോ Google ഇമെയിൽ വിലാസം ഇവിടെ ചേർക്കാം. അവർക്ക് സ്വന്തം ഫോണിൽ Google വഴി നേരിട്ട് ലോഗിൻ ചെയ്യാം.',
    addEmailLabel: 'ഇമെയിൽ വിലാസം (Email)',
    addEmailPlaceholder: 'ഉദാ: volunteer@gmail.com',
    invalidEmailError: 'ദയവായി ശരിയായ ഇമെയിൽ വിലാസം നൽകുക.',
    duplicateEmailError: 'ഈ ഇമെയിലിന് ഇതിനകം അനുമതിയുണ്ട്.',
    addUsernameLabel: 'യൂസർനെയിം',
    addUsernamePlaceholder: 'ഉദാ: volunteer1',
    addPasswordLabel: 'പാസ്‌വേഡ്',
    addPasswordPlaceholder: 'കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ',
    collaboratorNameLabel: 'പേര് / കുറിപ്പ് (ഐച്ഛികം)',
    collaboratorNamePlaceholder: 'ഉദാ: വളണ്ടിയർ, സെക്രട്ടറി',
    accessRoleLabel: 'അനുമതി നില',
    roleFullAdmin: 'ഫുൾ അഡ്മിൻ (Full Admin)',
    roleFullAdminDesc: 'രജിസ്ട്രേഷനുകൾ നിയന്ത്രിക്കാനും സ്കാൻ ചെയ്യാനും പ്രോഗ്രാം വിവരങ്ങളും ഇമെയിൽ ആക്സസും മാറ്റാനും കഴിയും.',
    roleScanner: 'ചെക്ക്-ഇൻ സ്റ്റാഫ് (Check-In)',
    roleScannerDesc: 'ലിസ്റ്റ് കാണാനും വിദ്യാർത്ഥികളുടെ QR ടിക്കറ്റ് സ്കാൻ ചെയ്ത് ഹാജർ രേഖപ്പെടുത്താനും കഴിയും.',
    addAccessBtn: 'ഇമെയിൽ ആക്സസ് നൽകുക',
    addingAccess: 'ചേർക്കുന്നു...',
    ownerBadgeLabel: 'പ്രധാന അഡ്മിൻ',
    sharedUsersHeading: 'അനുമതിയുള്ള ഇമെയിലുകൾ',
    noSharedUsers: 'ഇതുവരെ അധിക ഇമെയിലുകൾ ചേർത്തിട്ടില്ല. മുകളിൽ ഇമെയിൽ നൽകി ആക്സസ് ഷെയർ ചെയ്യാം.',
    duplicateUsernameError: 'ഈ യൂസർനെയിം ഇതിനകം നിലവിലുണ്ട്.',
    accessAddedMsg: 'ഇമെയിൽ ചേർത്തു. താഴെയുള്ള അഡ്മിൻ ലിങ്ക് ഷെയർ ചെയ്താൽ അവർക്ക് Google വഴി ലോഗിൻ ചെയ്യാം.',
    revokeAccessBtn: 'നീക്കം ചെയ്യുക',
    adminShareLinkLabel: 'അഡ്മിൻ സൈൻ ഇൻ ലിങ്ക്',

    metricTotal: 'ആകെ രജിസ്ട്രേഷൻ',
    metricAttended: 'പങ്കെടുത്തവർ',
    metricPending: 'ബാക്കിയുള്ളവർ',
    metricRate: 'ഹാജർ നിരക്ക്',
    searchPlaceholder: 'പേര്, ഫോൺ, ടിക്കറ്റ്, ഇൻസ്റ്റിറ്റ്യൂട്ട്, യൂണിറ്റ് തിരയുക...',
    filterAll: 'എല്ലാം',
    filterAttended: 'പങ്കെടുത്തവർ',
    filterPending: 'ബാക്കിയുള്ളവർ',
    exportCsvBtn: 'Excel (CSV)',
    exportPdfBtn: 'PDF ഡൗൺലോഡ്',
    refreshBtn: 'പുതുക്കുക',
    noRegistrationsTitle: 'ഇതുവരെ രജിസ്ട്രേഷനുകളില്ല',
    noRegistrationsDesc: 'പോസ്റ്ററിലെ രജിസ്ട്രേഷൻ QR ഷെയർ ചെയ്യുമ്പോൾ വിദ്യാർത്ഥികൾ ഇവിടെ ലിസ്റ്റ് ചെയ്യപ്പെടും.',
    noSearchResults: 'തിരയലിന് അനുയോജ്യമായ വിവരങ്ങൾ കണ്ടെത്തിയില്ല.',
    statusAttended: 'ചെക്ക്-ഇൻ ചെയ്തു',
    statusPending: 'രജിസ്റ്റർ ചെയ്തു',
    colTicket: 'ടിക്കറ്റ്',
    colStudent: 'വിദ്യാർത്ഥി',
    colClassSchool: 'വയസ്സ് & ഇൻസ്റ്റിറ്റ്യൂട്ട്',
    colPlace: 'യൂണിറ്റ്',
    colStatus: 'സ്റ്റാറ്റസ്',
    colActions: 'നടപടി',
    manualCheckInAction: 'ചെക്ക്-ഇൻ',
    deleteAction: 'നീക്കം ചെയ്യുക',
    confirmDelete: 'ഈ രജിസ്ട്രേഷൻ സ്ഥിരമായി നീക്കം ചെയ്യണോ?',

    scannerTitle: 'QR ടിക്കറ്റ് ചെക്ക്-ഇൻ',
    scannerSubtitle: 'വിദ്യാർത്ഥിയുടെ ടിക്കറ്റിലെ QR കോഡ് ക്യാമറയിൽ കാണിക്കുക.',
    startCameraBtn: 'ക്യാമറ സ്കാനർ തുറക്കുക',
    stopCameraBtn: 'ക്യാമറ നിർത്തുക',
    scanNextBtn: 'അടുത്ത ടിക്കറ്റ് സ്കാൻ ചെയ്യുക',
    manualEntryLabel: 'അല്ലെങ്കിൽ ടിക്കറ്റ് നമ്പർ നൽകുക',
    manualEntryPlaceholder: 'ഉദാ: PE-1001',
    verifyTicketBtn: 'പരിശോധിക്കുക',
    cameraPermissionHint: 'ക്യാമറ അനുമതി നൽകുക. മൊബൈലിലെ പിൻ ക്യാമറയാണ് കൂടുതൽ അനുയോജ്യം.',
    resultCheckedIn: 'ചെക്ക്-ഇൻ വിജയിച്ചു',
    resultCheckedInDesc: 'ഹാജർ വിജയകരമായി രേഖപ്പെടുത്തി.',
    resultAlreadyCheckedIn: 'ഇതിനകം ചെക്ക്-ഇൻ ചെയ്തു',
    resultCheckedInAt: 'ചെക്ക്-ഇൻ സമയം',
    resultInvalidTicket: 'അസാധുവായ ടിക്കറ്റ്',
    resultInvalidDesc: 'ഈ QR കോഡ് അല്ലെങ്കിൽ ടിക്കറ്റ് നമ്പർ രജിസ്ട്രേഷൻ പട്ടികയിൽ ഇല്ല.',

    posterQrTitle: 'പോസ്റ്റർ രജിസ്ട്രേഷൻ QR',
    posterQrSubtitle: 'പോസ്റ്ററുകളിൽ വെക്കാനും വാട്സ്ആപ്പിൽ ഷെയർ ചെയ്യാനും ഈ QR ഡൗൺലോഡ് ചെയ്യുക.',
    studentLinkLabel: 'വിദ്യാർത്ഥി രജിസ്ട്രേഷൻ ലിങ്ക്',
    copyLinkBtn: 'ലിങ്ക് കോപ്പി',
    copiedBtn: 'കോപ്പി ചെയ്തു',
    downloadPosterCardBtn: 'പോസ്റ്റർ QR കാർഡ് ഡൗൺലോഡ്',
    downloadQrOnlyBtn: 'QR മാത്രം ഡൗൺലോഡ് (PNG)',
    scanToRegisterLabel: 'രജിസ്റ്റർ ചെയ്യാൻ സ്കാൻ ചെയ്യുക',

    settingsTitle: 'പ്രോഗ്രാം വിവരങ്ങൾ',
    settingsSubtitle: 'പ്രോഗ്രാമിന്റെ പേര്, തീയതി, സ്ഥലം എന്നിവ ഇവിടെ മാറ്റാം. ഇത് ടിക്കറ്റിലും പോസ്റ്ററിലും ഉടൻ മാറും.',
    programNameEnLabel: 'പ്രോഗ്രാം പേര് (English)',
    programNameMlLabel: 'പ്രോഗ്രാം പേര് (മലയാളം)',
    programDateLabel: 'തീയതി & സമയം (English)',
    programDateMlLabel: 'തീയതി & സമയം (മലയാളം)',
    programVenueEnLabel: 'സ്ഥലം (English)',
    programVenueMlLabel: 'സ്ഥലം (മലയാളം)',
    defaultLangLabel: 'പ്രാഥമിക ഭാഷ (Default Language)',
    registrationOpenLabel: 'പുതിയ രജിസ്ട്രേഷൻ സ്വീകരിക്കുക',
    saveSettingsBtn: 'മാറ്റങ്ങൾ സേവ് ചെയ്യുക',
    savingSettings: 'സേവ് ചെയ്യുന്നു...',
    settingsSavedMsg: 'പ്രോഗ്രാം വിവരങ്ങൾ വിജയകരമായി പുതുക്കി.',
    coverImageLabel: 'രജിസ്ട്രേഷൻ പേജ് കവർ ഫോട്ടോ',
    coverImageHint: 'വിദ്യാർത്ഥി രജിസ്ട്രേഷൻ പേജിൽ കാണിക്കേണ്ട പോസ്റ്റർ അല്ലെങ്കിൽ ബാനർ അപ്‌ലോഡ് ചെയ്യാം (JPG, PNG, WebP — പരമാവധി 5 MB).',
    uploadCoverBtn: 'കവർ ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക',
    changeCoverBtn: 'കവർ ഫോട്ടോ മാറ്റുക',
    uploadingCover: 'അപ്‌ലോഡ് ചെയ്യുന്നു...',
    resetCoverBtn: 'ഡിഫോൾട്ട് ആക്കുക',
    coverUpdatedMsg: 'രജിസ്ട്രേഷൻ പേജ് കവർ ഫോട്ടോ അപ്ഡേറ്റ് ചെയ്തു.',
    coverResetMsg: 'ഡിഫോൾട്ട് കവർ ഫോട്ടോ പുനഃസ്ഥാപിച്ചു.',
    coverTooLargeError: 'ഫയൽ വലുപ്പം കൂടുതലാണ്. 5 MB-യിൽ താഴെയുള്ള ഇമേജ് തിരഞ്ഞെടുക്കുക.',
    coverInvalidTypeError: 'JPG, PNG, അല്ലെങ്കിൽ WebP ഇമേജ് ഫയൽ മാത്രം തിരഞ്ഞെടുക്കുക.',
    coverUsingDefault: 'ഡിഫോൾട്ട് കവർ',
    coverUsingCustom: 'കസ്റ്റം കവർ സജീവം',

    pwaInstallBtn: 'ആപ്പ് ഇൻസ്റ്റാൾ',
    pwaIosGuideTitle: 'ഹോം സ്ക്രീനിലേക്ക് ചേർക്കുക',
    pwaIosGuideSubtitle: 'വെന്നിയൂർ മഹല്ല് — മുതഅല്ലിം സമ്മേളനം',
    pwaIosStep1: 'Safari ബ്രൗസറിന്റെ താഴെയുള്ള Share ബട്ടൺ അമർത്തുക.',
    pwaIosStep2: 'താഴേക്ക് സ്ക്രോൾ ചെയ്ത് Add to Home Screen തിരഞ്ഞെടുക്കുക.',
    pwaCloseBtn: 'അടയ്ക്കുക',
    pwaOfflineBanner: 'ഇന്റർനെറ്റ് ബന്ധമില്ല. രജിസ്ട്രേഷൻ നൽകാനും ചെക്ക്-ഇൻ ചെയ്യാനും ഓൺലൈനിലേക്ക് വരുക.',
  },
};
