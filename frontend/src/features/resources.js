import { Badge, fmtDate, fmtDateTime, TeacherCodeCell } from '../components/ui'
import { createElement as h } from 'react'

const GENDER = [['M', 'Male'], ['F', 'Female']]
const gender = (r) => (r.gender === 'M' ? 'Male' : r.gender === 'F' ? 'Female' : '—')
const badge = (k) => (r) => h(Badge, { value: r[k] }, String(r[k]))
const yes = (k) => (r) => (r[k] ? 'Yes' : 'No')
const streams = { endpoint: '/academics/streams/', label: 'label' }
const schoolClasses = { endpoint: '/academics/classes/', label: 'name' }
const termsList = { endpoint: '/academics/terms/', label: 'name' }
const yearsList = { endpoint: '/academics/years/', label: 'name' }
const subjects = { endpoint: '/academics/subjects/', label: (s) => `${s.code} - ${s.name}`, params: { is_archived: false } }
const teachersByUser = { endpoint: '/teachers/', value: 'user_id', label: 'full_name' }
const feeCategories = { endpoint: '/finance/categories/', label: 'name' }

export const R = {
  students: {
    title: 'Students', singular: 'student', endpoint: '/students/', ordering: 'last_name',
    removeLabel: 'Archive', canPermanentDelete: true, enableBulkSelect: true,
    columns: [
      { key: 'index_no', label: 'Index no.' },
      { key: 'candidate_no', label: 'Senior candidate no.' },
      { key: 'full_name', label: 'Name' },
      { key: 'gender', label: 'Gender', render: gender },
      { key: 'section', label: 'Section', render: (r) => (r.section === 'BOARDING' ? 'Boarding' : 'Day') },
      { key: 'stream_label', label: 'Class / stream' },
      { key: 'is_archived', label: 'Status', render: (r) => (r.is_archived ? h('span', { className: 'badge danger' }, 'Archived') : h('span', { className: 'badge success' }, 'Active')) },
      { key: 'created_at', label: 'Added', render: (r) => fmtDate(r.created_at) },
    ],
    filters: [
      { name: 'is_archived', label: 'All records', options: [['false', 'Active only'], ['true', 'Archived only']] },
      { name: 'gender', label: 'All genders', options: GENDER },
      { name: 'section', label: 'All sections', options: [['DAY', 'Day section'], ['BOARDING', 'Boarding section']] },
      { name: 'ordering', label: 'Sort: name', options: [['-created_at', 'Newest added'], ['-updated_at', 'Recently modified']] },
    ],
    fields: [
      { name: 'index_no', label: 'Index number', help: 'Leave blank to generate automatically during admission. Parents can use this number to sign in.' },
      { name: 'candidate_no', label: 'Senior exam candidate number', help: 'Optional; use for senior/Form 4 and Form 6 candidates.' },
      { name: 'first_name', label: 'First name', required: true }, { name: 'last_name', label: 'Last name', required: true },
      { name: 'gender', label: 'Gender', type: 'select', options: GENDER, required: true },
      { name: 'section', label: 'Section (Day or Boarding)', type: 'select', options: [['DAY', 'Day Student'], ['BOARDING', 'Boarding Student']], default: 'DAY' },
      { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
      { name: 'stream', label: 'Class & stream', type: 'select', options: streams },
      { name: 'parent_ids', label: 'Parents / guardians', type: 'multiselect', options: { endpoint: '/parents/', label: 'full_name' } },
      { name: 'photo', label: 'Photo', type: 'file' }],
  },
  parents: {
    title: 'Parents', singular: 'parent', endpoint: '/parents/', removeLabel: 'Deactivate', canPermanentDelete: true, enableBulkSelect: true,
    columns: [{ key: 'full_name', label: 'Name' }, { key: 'username', label: 'Username' }, { key: 'phone', label: 'Phone' }, { key: 'address', label: 'Address' },
      { key: 'children', label: 'Children', render: (r) => r.children.map((c) => c.name).join(', ') || '—' }, { key: 'is_active', label: 'Active', render: yes('is_active') }],
    filters: [{ name: 'is_active', label: 'All accounts', options: [['true', 'Active'], ['false', 'Inactive']] }],
    fields: [{ name: 'username', label: 'Username', required: true }, { name: 'first_name', label: 'First name', required: true }, { name: 'last_name', label: 'Last name', required: true },
      { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone' }, { name: 'address', label: 'Address' },
      { name: 'photo', label: 'Profile picture', type: 'file' },
      { name: 'password', label: 'Password', type: 'password', required: true, help: 'On edit, leave blank to keep the current password. Entering one resets the credentials.' },
      { name: 'child_ids', label: 'Children', type: 'multiselect', options: { endpoint: '/students/', label: (s) => `${s.full_name} (${s.index_no})` } },
      { name: 'is_active', label: 'Account active', type: 'checkbox', default: true }],
  },
  teachers: {
    title: 'Teachers', singular: 'teacher', endpoint: '/teachers/', removeLabel: 'Archive', canPermanentDelete: true, enableBulkSelect: true, params: {},
    columns: [{ key: 'full_name', label: 'Name' }, { key: 'username', label: 'Username' },
      { key: 'signin_code', label: 'Sign-in code', render: (r) => h(TeacherCodeCell, { code: r.signin_code }) },
      { key: 'phone', label: 'Phone' },
      { key: 'assignments', label: 'Subjects', render: (r) => [...new Set((r.assignments || []).map((a) => a.code))].join(', ') || '—' },
      { key: 'is_archived', label: 'Status', render: (r) => (r.is_archived ? h('span', { className: 'badge danger' }, 'Archived') : h('span', { className: 'badge success' }, 'Active')) }],
    filters: [
      { name: 'is_archived', label: 'All records', options: [['false', 'Active only'], ['true', 'Archived only']] },
      { name: 'gender', label: 'All genders', options: GENDER },
    ],
    fields: [{ name: 'username', label: 'Username', required: true }, { name: 'first_name', label: 'First name', required: true }, { name: 'last_name', label: 'Last name', required: true },
      { name: 'gender', label: 'Gender', type: 'select', options: GENDER, required: true }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone' },
      { name: 'password', label: 'Password', type: 'password', required: true, help: 'Set by the administrator. Never use the teacher\'s name.' },
      { name: 'signin_code', label: 'Teacher sign-in code', help: 'Leave blank to generate automatically on create, or leave blank to keep the current code on edit. Memorable codes must be unique and not bare subject names.' },
      { name: 'bio', label: 'Biography', type: 'textarea' },
      { name: 'nationality', label: 'Nationality' },
      { name: 'marital_status', label: 'Marital status', type: 'radio', options: [['SINGLE', 'Single'], ['MARRIED', 'Married'], ['DIVORCED', 'Divorced'], ['WIDOWED', 'Widowed']] },
      { name: 'qualification', label: 'Highest qualification' }, { name: 'years_experience', label: 'Years of experience', type: 'number', min: 0, default: 0 },
      { name: 'languages', label: 'Languages spoken', type: 'checkboxes', options: [['English', 'English'], ['Swahili', 'Swahili'], ['Luganda', 'Luganda'], ['Runyankole', 'Runyankole'], ['Other', 'Other']] },
      { name: 'address', label: 'Address' }, { name: 'photo', label: 'Profile picture', type: 'file' },
      { name: 'class_stream_ids', label: 'Class teacher for', type: 'multiselect', options: streams }],
  },
  staff: {
    title: 'Staff', singular: 'staff member', endpoint: '/staff/', removeLabel: 'Deactivate', canPermanentDelete: true, enableBulkSelect: true,
    columns: [{ key: 'name', label: 'Name' }, { key: 'gender', label: 'Gender', render: gender }, { key: 'category', label: 'Category' }, { key: 'position', label: 'Position' },
      { key: 'department', label: 'Department' }, { key: 'contact', label: 'Contact' }, { key: 'status', label: 'Status', render: badge('status') }],
    filters: [{ name: 'category', label: 'All categories', options: [['TEACHING', 'Teaching'], ['NON_TEACHING', 'Non-teaching']] }, { name: 'status', label: 'Any status', options: [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']] }],
    fields: [{ name: 'name', label: 'Full name', required: true }, { name: 'gender', label: 'Gender', type: 'select', options: GENDER, required: true },
      { name: 'category', label: 'Category', type: 'select', options: [['TEACHING', 'Teaching'], ['NON_TEACHING', 'Non-teaching']], required: true },
      { name: 'position', label: 'Position', required: true }, { name: 'department', label: 'Department' }, { name: 'contact', label: 'Contact' },
      { name: 'bio', label: 'Biography', type: 'textarea' }, { name: 'nationality', label: 'Nationality' },
      { name: 'marital_status', label: 'Marital status', type: 'radio', options: [['SINGLE', 'Single'], ['MARRIED', 'Married'], ['DIVORCED', 'Divorced'], ['WIDOWED', 'Widowed']] },
      { name: 'qualification', label: 'Highest qualification' }, { name: 'years_experience', label: 'Years of experience', type: 'number', min: 0, default: 0 },
      { name: 'languages', label: 'Languages spoken', type: 'checkboxes', options: [['English', 'English'], ['Swahili', 'Swahili'], ['Luganda', 'Luganda'], ['Runyankole', 'Runyankole'], ['Other', 'Other']] },
      { name: 'address', label: 'Address' },
      { name: 'status', label: 'Status', type: 'select', options: [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']], default: 'ACTIVE' }],
  },
  classes: { title: 'Classes', singular: 'class', endpoint: '/academics/classes/', removeLabel: 'Delete',
    columns: [{ key: 'name', label: 'Class' }, { key: 'order', label: 'Order' }],
    fields: [{ name: 'name', label: 'Class name', required: true }, { name: 'order', label: 'Order', type: 'number', default: 0 }] },
  streams: { title: 'Streams', singular: 'stream', endpoint: '/academics/streams/', removeLabel: 'Delete',
    columns: [{ key: 'class_name', label: 'Class' }, { key: 'name', label: 'Stream' }, { key: 'class_teacher_name', label: 'Class teacher' }],
    fields: [{ name: 'school_class', label: 'Class', type: 'select', options: { endpoint: '/academics/classes/', label: 'name' }, required: true },
      { name: 'name', label: 'Stream name', required: true }, { name: 'class_teacher', label: 'Class teacher', type: 'select', options: teachersByUser }] },
  subjects: { title: 'Subjects', singular: 'subject', endpoint: '/academics/subjects/', removeLabel: 'Archive',
    columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Subject' }, { key: 'number_of_papers', label: 'Papers' }, { key: 'is_archived', label: 'Archived', render: yes('is_archived') }],
    fields: [{ name: 'name', label: 'Subject name', required: true }, { name: 'code', label: 'Subject code (unique)', required: true },
      { name: 'number_of_papers', label: 'Number of papers', type: 'number', min: 1, default: 1, required: true },
      { name: 'classes', label: 'Taught in classes', type: 'multiselect', options: { endpoint: '/academics/classes/', label: 'name' } },
      { name: 'is_archived', label: 'Archived', type: 'checkbox' }] },
  assignments: { title: 'Teaching assignments', singular: 'assignment', endpoint: '/academics/assignments/', removeLabel: 'Deactivate',
    columns: [
      { key: 'teacher_name', label: 'Teacher' },
      { key: 'stream_label', label: 'Class / stream' },
      { key: 'subject_name', label: 'Subject' },
      { key: 'paper_number', label: 'Paper' },
      { key: 'teacher_subject_code', label: 'Subject code' },
      { key: 'is_active', label: 'Status', render: (r) => (r.is_active ? h('span', { className: 'badge success' }, 'Active') : h('span', { className: 'badge danger' }, 'Ended')) },
      { key: 'created_at', label: 'Assigned on', render: (r) => (r.created_at ? fmtDate(r.created_at) : '—') },
    ],
    filters: [
      { name: 'stream__school_class', label: 'All classes', options: schoolClasses },
      { name: 'subject', label: 'All subjects', options: subjects },
      { name: 'teacher', label: 'All teachers', options: teachersByUser },
      { name: 'is_active', label: 'Status', options: [['true', 'Active only'], ['false', 'Ended only']] },
    ],
    fields: [
      { name: 'teacher', label: 'Teacher', type: 'select', options: teachersByUser, required: true },
      { name: 'stream', label: 'Class & stream', type: 'select', options: streams, required: true },
      { name: 'subject', label: 'Subject', type: 'select', options: subjects, required: true },
      { name: 'paper_number', label: 'Paper number', type: 'number', min: 1, default: 1, required: true },
      { name: 'teacher_subject_code', label: 'Assigned subject code', help: 'Optional identifier set by the administrator.' },
      { name: 'is_active', label: 'Active assignment', type: 'checkbox', default: true },
    ] },
  years: { title: 'Academic years', singular: 'academic year', endpoint: '/academics/years/', removeLabel: 'Delete',
    columns: [{ key: 'name', label: 'Year' }, { key: 'start_date', label: 'Start', render: (r) => fmtDate(r.start_date) }, { key: 'end_date', label: 'End', render: (r) => fmtDate(r.end_date) }, { key: 'is_active', label: 'Active', render: yes('is_active') }],
    fields: [{ name: 'name', label: 'Name (e.g. 2026)', required: true }, { name: 'start_date', label: 'Start date', type: 'date', required: true }, { name: 'end_date', label: 'End date', type: 'date', required: true },
      { name: 'is_active', label: 'Active (only one at a time)', type: 'checkbox' }] },
  terms: { title: 'Terms', singular: 'term', endpoint: '/academics/terms/', removeLabel: 'Delete',
    columns: [{ key: 'year_name', label: 'Year' }, { key: 'name', label: 'Term' }, { key: 'start_date', label: 'Start', render: (r) => fmtDate(r.start_date) }, { key: 'end_date', label: 'End', render: (r) => fmtDate(r.end_date) }, { key: 'is_active', label: 'Active', render: yes('is_active') }],
    fields: [{ name: 'year', label: 'Academic year', type: 'select', options: { endpoint: '/academics/years/', label: 'name' }, required: true }, { name: 'name', label: 'Term name', required: true },
      { name: 'start_date', label: 'Start date', type: 'date', required: true }, { name: 'end_date', label: 'End date', type: 'date', required: true }, { name: 'is_active', label: 'Active (only one at a time)', type: 'checkbox' }] },
  grading: { title: 'Grade bands', singular: 'grade band', endpoint: '/academics/grading/', removeLabel: 'Delete', search: false,
    columns: [{ key: 'grade', label: 'Grade' }, { key: 'minimum', label: 'Minimum' }, { key: 'maximum', label: 'Maximum' }, { key: 'description', label: 'Description' }, { key: 'remark', label: 'Remark' }],
    fields: [{ name: 'minimum', label: 'Minimum mark (%)', type: 'number', step: '0.01', required: true }, { name: 'maximum', label: 'Maximum mark (%)', type: 'number', step: '0.01', required: true },
      { name: 'grade', label: 'Grade', required: true }, { name: 'description', label: 'Description' }, { name: 'remark', label: 'Remark' }] },
  examTypes: { title: 'Examination types', singular: 'examination type', endpoint: '/academics/exam-types/', removeLabel: 'Delete', search: false,
    columns: [{ key: 'name', label: 'Name' }, { key: 'code', label: 'Code' }, { key: 'weight', label: 'Weight' }, { key: 'default_max', label: 'Default max' }, { key: 'is_active', label: 'Active', render: yes('is_active') }],
    fields: [{ name: 'name', label: 'Name', required: true }, { name: 'code', label: 'Code (e.g. BOT)', required: true }, { name: 'weight', label: 'Weight in final mark', type: 'number', step: '0.01', required: true },
      { name: 'default_max', label: 'Default maximum mark', type: 'number', step: '0.01', required: true }, { name: 'order', label: 'Column order', type: 'number', default: 0 }, { name: 'is_active', label: 'Active', type: 'checkbox', default: true }] },
  timetable: { title: 'Timetable', singular: 'timetable slot', endpoint: '/timetable/', removeLabel: 'Delete', search: false,
    columns: [{ key: 'day_name', label: 'Day' }, { key: 'period', label: 'Period' }, { key: 'stream_label', label: 'Class / stream' }, { key: 'subject_name', label: 'Subject' }, { key: 'teacher_name', label: 'Teacher' }, { key: 'room', label: 'Room' }],
    fields: [{ name: 'stream', label: 'Class & stream', type: 'select', options: streams, required: true }, { name: 'day', label: 'Day', type: 'select', required: true, options: [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday']] },
      { name: 'period', label: 'Period', type: 'number', required: true }, { name: 'start_time', label: 'Start time', type: 'time' }, { name: 'end_time', label: 'End time', type: 'time' },
      { name: 'subject', label: 'Subject', type: 'select', options: subjects, required: true }, { name: 'teacher', label: 'Teacher', type: 'select', options: teachersByUser, required: true }, { name: 'room', label: 'Room' }] },
  events: { title: 'Events', singular: 'event', endpoint: '/events/', removeLabel: 'Delete',
    columns: [{ key: 'title', label: 'Title' }, { key: 'kind', label: 'Type' }, { key: 'audience', label: 'Audience' }, { key: 'start_date', label: 'Starts', render: (r) => fmtDate(r.start_date) }, { key: 'end_date', label: 'Ends', render: (r) => fmtDate(r.end_date) }],
    fields: [{ name: 'title', label: 'Title', required: true }, { name: 'kind', label: 'Type', type: 'select', required: true, default: 'EVENT', options: [['EVENT', 'School event'], ['MEETING', 'Meeting'], ['EXAM', 'Examination schedule'], ['ACADEMIC', 'Academic date'], ['HOLIDAY', 'Holiday'], ['ANNOUNCEMENT', 'Announcement']] },
      { name: 'audience', label: 'Audience', type: 'select', required: true, default: 'ALL', options: [['ALL', 'Everyone'], ['TEACHER', 'Teachers'], ['PARENT', 'Parents']] },
      { name: 'start_date', label: 'Start date', type: 'date', required: true }, { name: 'end_date', label: 'End date', type: 'date' }, { name: 'description', label: 'Description', type: 'textarea' }] },
  users: { title: 'User accounts', singular: 'user', endpoint: '/auth/users/', removeLabel: 'Deactivate', canPermanentDelete: true, canDeleteParentOnly: true,
    columns: [{ key: 'full_name', label: 'Name' }, { key: 'username', label: 'Username' }, { key: 'role', label: 'Role', render: badge('role') }, { key: 'is_active', label: 'Active', render: yes('is_active') }],
    filters: [{ name: 'role', label: 'All roles', options: [['ADMIN', 'Admin'], ['BURSAR', 'Bursar'], ['TEACHER', 'Teacher'], ['PARENT', 'Parent']] }],
    fields: [{ name: 'username', label: 'Username', required: true }, { name: 'first_name', label: 'First name' }, { name: 'last_name', label: 'Last name' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone' },
      { name: 'role', label: 'Role', type: 'select', required: true, options: [['ADMIN', 'Admin'], ['BURSAR', 'Bursar'], ['TEACHER', 'Teacher'], ['PARENT', 'Parent']] },
      { name: 'password', label: 'Password', type: 'password', required: true, help: 'Leave blank on edit to keep the current password.' }, { name: 'is_active', label: 'Active', type: 'checkbox', default: true }] },
  feeCategories: { title: 'Fee Categories', singular: 'fee category', endpoint: '/finance/categories/',
    columns: [
      { key: 'name', label: 'Category Name' },
      { key: 'code', label: 'Code' },
      { key: 'description', label: 'Description' },
      { key: 'is_approved', label: 'Approval Status', render: (r) => (r.is_approved ? h('span', { className: 'badge success' }, 'Approved') : h('span', { className: 'badge warning' }, 'Pending Admin Approval')) },
      { key: 'is_active', label: 'Active', render: yes('is_active') }
    ],
    fields: [
      { name: 'name', label: 'Category Name (e.g. Tuition, Boarding, Meals, Transport)', required: true },
      { name: 'code', label: 'Code (e.g. TUITION, BOARDING, MEALS)', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'is_active', label: 'Active', type: 'checkbox', default: true }
    ]
  },
  feeStructures: { title: 'Fee Structures', singular: 'fee structure', endpoint: '/finance/structures/',
    filters: [
      { name: 'school_class', label: 'All classes', options: schoolClasses },
      { name: 'term', label: 'All terms', options: termsList },
      { name: 'category', label: 'All categories', options: feeCategories }
    ],
    columns: [
      { key: 'class_name', label: 'Class' },
      { key: 'term_name', label: 'Term' },
      { key: 'category_name', label: 'Fee Category' },
      { key: 'amount', label: 'Amount (UGX)', render: (r) => `UGX ${Number(r.amount || 0).toLocaleString()}` },
      { key: 'section', label: 'Section' },
      { key: 'description', label: 'Notes' }
    ],
    fields: [
      { name: 'school_class', label: 'Class', type: 'select', required: true, options: schoolClasses },
      { name: 'academic_year', label: 'Academic Year', type: 'select', options: yearsList, help: 'Optional: auto-detected from Term or active year' },
      { name: 'term', label: 'Term (Leave empty for annual/all terms)', type: 'select', options: termsList },
      { name: 'category', label: 'Fee Category', type: 'select', required: true, options: feeCategories },
      { name: 'amount', label: 'Amount (UGX)', type: 'number', required: true },
      { name: 'section', label: 'Section', type: 'select', options: [['ALL', 'All Sections'], ['DAY', 'Day Only'], ['BOARDING', 'Boarding Only']] },
      { name: 'description', label: 'Notes / Details', type: 'textarea' }
    ]
  },
  expenses: { title: 'School Expenses', singular: 'expense', endpoint: '/finance/expenses/',
    filters: [
      { name: 'category', label: 'All categories', options: [
        ['SALARIES', 'Staff Salaries & Allowances'],
        ['MAINTENANCE', 'Repairs & Maintenance'],
        ['UTILITIES', 'Utilities (Water, Power, Internet)'],
        ['FOOD_SUPPLIES', 'Food & Kitchen Supplies'],
        ['ADMINISTRATION', 'Administrative Expenses'],
        ['EQUIPMENT', 'Equipment & Furniture'],
        ['ACADEMIC', 'Academic & Exams Materials'],
        ['TRANSPORT', 'Vehicle Fuel & Transport'],
        ['OTHER', 'Other Expenses']
      ]}
    ],
    columns: [
      { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
      { key: 'title', label: 'Description' },
      { key: 'category', label: 'Category' },
      { key: 'recipient', label: 'Paid To' },
      { key: 'payment_method', label: 'Method' },
      { key: 'amount', label: 'Amount (UGX)', render: (r) => `UGX ${Number(r.amount || 0).toLocaleString()}` },
      { key: 'approved_by_name', label: 'Approved By' }
    ],
    fields: [
      { name: 'title', label: 'Title / Description', required: true },
      { name: 'category', label: 'Expense Category', type: 'select', required: true, options: [
        ['SALARIES', 'Staff Salaries & Allowances'],
        ['MAINTENANCE', 'Repairs & Maintenance'],
        ['UTILITIES', 'Utilities (Water, Power, Internet)'],
        ['FOOD_SUPPLIES', 'Food & Kitchen Supplies'],
        ['ADMINISTRATION', 'Administrative Expenses'],
        ['EQUIPMENT', 'Equipment & Furniture'],
        ['ACADEMIC', 'Academic & Exams Materials'],
        ['TRANSPORT', 'Vehicle Fuel & Transport'],
        ['OTHER', 'Other Expenses']
      ]},
      { name: 'amount', label: 'Amount (UGX)', type: 'number', required: true },
      { name: 'date', label: 'Date of Expenditure', type: 'date', required: true },
      { name: 'payment_method', label: 'Payment Method', type: 'select', required: true, options: [
        ['CASH', 'Cash'],
        ['BANK', 'Bank Transfer'],
        ['MOBILE_MONEY', 'Mobile Money'],
        ['OTHER', 'Other']
      ]},
      { name: 'recipient', label: 'Paid To (Recipient)', required: true },
      { name: 'receipt_voucher', label: 'Receipt / Voucher Ref' },
      { name: 'notes', label: 'Additional Notes', type: 'textarea' }
    ]
  },
  attendance: { title: 'Attendance records', endpoint: '/attendance/', readOnly: true, ordering: '-date',
    filters: [
      { name: 'stream__school_class', label: 'All classes', options: schoolClasses },
      { name: 'subject', label: 'All subjects', options: subjects },
      { name: 'student__gender', label: 'All genders', options: GENDER },
      { name: 'term__year', label: 'All years', options: yearsList },
      { name: 'term', label: 'All terms', options: termsList },
      { name: 'status', label: 'Any status', options: [['PRESENT', 'Present'], ['ABSENT', 'Absent'], ['LATE', 'Late'], ['EXCUSED', 'Excused']] },
    ],
    columns: [
      { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
      { key: 'student_name', label: 'Student' },
      { key: 'gender', label: 'Gender', render: gender },
      { key: 'class', label: 'Class / Stream', render: (r) => (r.class_name ? `${r.class_name} ${r.stream_name || ''}`.trim() : (r.stream_name || '—')) },
      { key: 'subject_name', label: 'Subject', render: (r) => r.subject_name || 'General / Daily' },
      { key: 'term_name', label: 'Term', render: (r) => r.term_name || '—' },
      { key: 'academic_year', label: 'Academic Year', render: (r) => r.academic_year || '—' },
      { key: 'status', label: 'Status', render: badge('status') },
    ] },
  audit: { title: 'Audit log', endpoint: '/audit/', readOnly: true,
    filters: [{ name: 'result', label: 'Any result', options: [['SUCCESS', 'Success'], ['FAILURE', 'Failure']] }],
    columns: [{ key: 'created_at', label: 'When', render: (r) => fmtDateTime(r.created_at) }, { key: 'actor_name', label: 'Actor' }, { key: 'role', label: 'Role' }, { key: 'action', label: 'Action' },
      { key: 'module', label: 'Module' }, { key: 'object_repr', label: 'Object' }, { key: 'result', label: 'Result', render: badge('result') }] },
}

export const EVENT_COLUMNS = R.events.columns
export const gradeCols = R.grading.columns
