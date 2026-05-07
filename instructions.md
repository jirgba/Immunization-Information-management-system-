# INSTRUCTIONS.TXT

## Project: Primary Health Care Immunization Information Management System (OPV Reminder System)

### OVERVIEW
Build a browser-based immunization information management system focused on OPV (Oral Polio Vaccine) schedule management with automated reminders. The system must operate entirely client-side (no backend server required) using HTML5, CSS, Bootstrap, and JavaScript.

---

### SYSTEM REQUIREMENTS

#### Core Features to Implement

1. **Child Registration Module**
   - Form to capture child's full name and date of birth
   - Validate inputs (name not empty, DOB valid and not future date)
   - Store registration data in browser's localStorage

2. **Automated OPV Schedule Calculation**
   - Based on Nigerian national schedule:
     - OPV 0: Due at birth (date of birth)
     - OPV 1: Due 6 weeks after birth (DOB + 42 days)
     - OPV 2: Due 10 weeks after birth (DOB + 70 days)
     - OPV 3: Due 14 weeks after birth (DOB + 98 days)
   - Calculate and store all due dates automatically upon registration

3. **Immunization Records Display**
   - Table showing all registered children with:
     - Child name
     - Date of birth
     - OPV 0 due date
     - OPV 1 due date
     - OPV 2 due date
     - OPV 3 due date
     - Status indicators (upcoming/due/overdue)
   - Sort/filter capabilities (optional but recommended)

4. **Reminder Notification System**
   - Monitor schedules daily and trigger notifications:
     - 4 days before each OPV due date
     - 3 days before each OPV due date
     - 1 day before each OPV due date
   - Use Browser Notification API (request permission on first load)
   - Notifications must include: child's name, vaccine dose, and days remaining

5. **Multi-page Navigation**
   - Dashboard/Home page with system overview
   - Registration page with input form
   - Records page with immunization table
   - Navigation bar/menu consistent across pages

---

### TECHNICAL SPECIFICATIONS

#### Technology Stack
- **HTML5** - Page structure
- **CSS3** - Styling and responsive design
- **Bootstrap 5** - UI components and grid system
- **JavaScript (ES6)** - All application logic
- **localStorage API** - Data persistence
- **Notification API** - Browser reminders

#### File Structure
```
immunization-system/
│
├── index.html          # Dashboard/Home page
├── registration.html   # Child registration form
├── records.html        # Immunization records table
├── css/
│   └── style.css       # Custom styles (if needed beyond Bootstrap)
├── js/
│   ├── main.js         # Core logic, shared functions
│   ├── registration.js  # Registration page functionality
│   ├── records.js      # Records display and management
│   └── reminders.js    # Notification and reminder logic
└── README.md           # Project documentation
```

---

### FUNCTIONAL IMPLEMENTATION DETAILS

#### 1. Data Structure (localStorage)
```javascript
// Store as array of child objects
children: [
  {
    id: unique identifier (timestamp or UUID),
    name: "Child Full Name",
    dob: "YYYY-MM-DD",
    opv0: "YYYY-MM-DD", // same as dob
    opv1: "YYYY-MM-DD", // dob + 42 days
    opv2: "YYYY-MM-DD", // dob + 70 days
    opv3: "YYYY-MM-DD", // dob + 98 days
    registeredDate: "YYYY-MM-DD"
  }
]
```

#### 2. Registration Page Logic
- On form submit:
  - Validate inputs
  - Generate unique ID
  - Calculate all OPV dates using date math
  - Save to localStorage (retrieve existing array, append new, re-save)
  - Show success message
  - Clear form or redirect to records

#### 3. Records Page Logic
- On page load:
  - Retrieve children array from localStorage
  - If empty, show "No children registered" message
  - Generate table rows with:
    - Child info
    - All due dates formatted nicely
    - Status badge (calculate based on current date)
      - "Overdue" if due date < today
      - "Due Soon" if due date within 7 days
      - "Upcoming" if due date > today + 7 days
      - "Completed" if dose administered (bonus feature)
  - Optional: Add "Mark as Completed" buttons for each dose

#### 4. Reminder System Implementation
- Create a function `checkAndSendReminders()` that:
  - Gets current date
  - Loops through all children
  - For each OPV dose, calculate days until due
  - If days until due is exactly 4, 3, or 1:
    - Check if notification already sent today (prevent duplicates)
    - Send browser notification
    - Log to console for debugging
- Call this function:
  - On page load
  - Every 6 hours (using setInterval)
  - Or use a more sophisticated approach with timestamps

#### 5. Notification Permission Handling
- On first visit to any page:
  - Check if Notification permission granted
  - If not, request permission
  - Store permission status in localStorage to avoid repeated requests
- Provide fallback for browsers without notification support

---

### PAGE DESIGNS

#### Dashboard (index.html)
- Hero section with system title and brief description
- Statistics cards showing:
  - Total registered children
  - Upcoming appointments (next 7 days)
  - Overdue doses (bonus)
- Navigation cards/buttons to Registration and Records
- Brief instructions for users

#### Registration Page (registration.html)
- Bootstrap form with:
  - Child's full name (text input, required)
  - Date of birth (date input, required, max=today)
  - Submit button (primary)
  - Cancel/Reset button (secondary)
- Display calculated schedule preview after submission
- Show success/error messages

#### Records Page (records.html)
- Bootstrap table with:
  - Responsive design (scroll on mobile)
  - Striped rows for readability
  - Sortable columns (optional with DataTables or custom JS)
- Filter options (bonus):
  - Search by child name
  - Filter by status (upcoming/due/overdue)
- Export to CSV (bonus feature)

---

### USER EXPERIENCE REQUIREMENTS

1. **Simplicity**: Interface must be intuitive for health workers with basic digital literacy
2. **Responsiveness**: Works on desktops, tablets, and smartphones
3. **Offline Capability**: All functions work without internet
4. **Clear Feedback**: Success/error messages for all actions
5. **Confirmation**: Dialog before destructive actions (if implemented)
6. **Loading States**: Show indicators during operations

---

### ADDITIONAL FEATURES (Time Permitting)

1. **Vaccination Status Tracking**
   - Checkboxes to mark doses as administered
   - Record administration date
   - Show completion status in records

2. **Data Export**
   - Export all records to CSV file
   - Print-friendly view of records

3. **Search/Filter**
   - Real-time search by child name
   - Filter by immunization status

4. **Defaulters List**
   - Separate view showing only overdue children
   - Highlight for follow-up action

5. **Simple Reports**
   - Coverage summary (percentage of children completing each dose)
   - Monthly registration count chart (using Chart.js if included)

---

### TESTING REQUIREMENTS

Test the system with:
1. Multiple browser types (Chrome, Firefox, Safari)
2. Mobile devices (phone and tablet views)
3. Offline mode (airplane mode)
4. Notification permissions (allow/block scenarios)
5. Edge cases:
   - Future dates (should be rejected)
   - Very old dates
   - Empty form submission
   - Special characters in names
   - localStorage full/disabled

---

### DOCUMENTATION

Create README.md with:
- Project title and description
- Features list
- Technologies used
- How to use (step-by-step instructions)
- Browser compatibility notes
- Future enhancements

---

### DELIVERABLES

The final submission must include:
1. All HTML, CSS, JavaScript files with clean, commented code
2. Working offline functionality
3. Proper notification system implementation
4. Responsive design throughout
5. Persistent data storage across sessions
6. Screenshots of working system (optional but recommended)

---

### CODE QUALITY STANDARDS

- Use meaningful variable/function names
- Comment complex logic
- Follow consistent indentation (2 or 4 spaces)
- Modularize code (separate concerns)
- Handle errors gracefully
- Avoid console.log in production (use only for debugging)
- Optimize localStorage reads/writes

---

### IMPLEMENTATION PRIORITY

**Phase 1 (Must Have):**
- Basic HTML pages with navigation
- Registration form with validation
- localStorage save/retrieve
- Records display table

**Phase 2 (Core Functionality):**
- OPV date calculation
- Status indicators
- Notification permission and basic reminders

**Phase 3 (Polish):**
- Dashboard statistics
- Enhanced UI with Bootstrap
- Mobile responsiveness

**Phase 4 (Extras):**
- Search/filter
- Export features
- Administered dose tracking

---

### START BUILDING

Begin with the basic HTML structure and navigation, then implement localStorage functionality, then add registration and records display. Finally, implement the reminder system and enhance the UI.

Remember: The system must work entirely offline with no server dependencies. Test frequently across devices!