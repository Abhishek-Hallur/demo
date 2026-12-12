# SafeRoad user guides

Use the guide for your role. The school must create the student record before a parent can request access. Drivers get their login from school staff; they do not sign themselves up.

## 1. Driver guide

### Before you start

- Get your SafeRoad email and password from the school transport office.
- Ask the school to assign your account a bus, route, and trip.
- Ask staff to print the QR code for your assigned bus and put it inside that bus.
- Use a phone with mobile data or Wi-Fi and allow location access. Live GPS needs an internet connection and a secure website address beginning with `https://`.

### Sign in and start a trip

1. Open the SafeRoad website and choose **Sign in**.
2. Enter the email and password given by the school, then choose **Sign in**. Google sign-in is only for accounts the school has set up with Google.
   - **You should see:** your driver home screen.
3. Choose **My route** or **Navigation** in the menu.
   - **You should see:** your assigned bus, route, stops, and trip. If none appears, ask the transport office to assign them.
4. Choose **Scan assigned bus**. Point the camera at the QR inside your bus. If camera scan is not available, enter the code printed beside the QR. Check that the bus number matches.
   - **You should see:** **Bus checked**. If it is the wrong bus, SafeRoad tells you which bus is assigned.
5. Choose **Start route**. When your phone asks, choose **Allow location**. Keep the browser open during the trip.
   - **You should see:** GPS status change to **GPS is sharing** and your bus location appear on the map.
6. For each student, choose the correct status: **Checked in**, **On bus**, **Dropped off**, or **Absent**. The totals update on the page.
   - **You should see:** the student's new status and updated counts. Parents and school staff can see updates after sync.
7. When the trip is complete, choose **Finish route**.

### Set up quick sign-in on your phone

1. Sign in once with the email and password given by the school.
2. Open **Profile** and choose **Set up this phone**.
3. Follow the phone message. It may ask for face check, fingerprint, or the phone PIN.
   - **You should see:** the phone listed under quick sign-in devices.
4. Next time, enter your school email on the sign-in page and choose **Driver: use face, fingerprint or phone PIN**.

Your phone handles that check. SafeRoad does not save a face photo or fingerprint. Use your school password if the phone cannot do a passkey.

### Common problems

- **No route assigned:** Contact the transport office. Ask them to assign your driver account to a bus, route, and trip.
- **Location is not sharing:** Turn on phone location, allow location for the browser, check internet, and reload the secure (`https://`) SafeRoad page. Keep the page open.
- **Bus scan does not work:** Check the bus number shown on the QR. Allow camera access. If this browser cannot scan, type the short code printed beside the QR. Ask staff to print a new QR if it is damaged.
- **Face/fingerprint sign-in does not work:** Use the school email and password. Open **Profile** and set up the phone again, or ask staff to remove the old phone from your driver account.
- **Sign-in details do not work:** Check for spaces and spelling. Use **Forgot password?** for an email/password account, or ask school staff to check that your driver account is active.
- **Student is missing from the list:** Ask the transport office to add the student to the school roster and trip. The driver may add or remove a student from a scheduled trip list, but only school staff can change the main student record.
- **A status will not save:** Check internet and try again. If it still fails, tell the transport office the route, student, approximate time, and error shown.

### Driver checklist

- [ ] I can sign in with the account from school.
- [ ] I see the correct bus, route, trip, and stop list.
- [ ] I checked the QR code inside my assigned bus before starting.
- [ ] GPS says it is sharing after I allow location.
- [ ] I can update a student's boarding status and see the counts change.
- [ ] I finish the trip when it is done.

---

## 2. Admin and school staff guide

### Before you start

- You need an active school manager or admin account. The system owner must set up the first admin account; the public sign-up form is for parent/guardian requests, not staff.
- Keep the guardian's 10-digit mobile number. SafeRoad creates a unique 10-character student ID when you save. Grade and emergency contact details are optional unless your school requires them.
- Have the bus, route, stops, driver details, and trip times ready if transport will start immediately.

### Enroll a student first

1. Sign in with your school staff account.
2. Open **Students** or **Student Management** from the menu (the page address is `/roster`).
3. Choose **Add Student**.
4. Enter the student's full name and guardian mobile number. SafeRoad creates the Student ID when you save. Add the student's email, grade/class, and emergency contact details only when available or needed by school policy.
5. **Parent Account is optional.** If the parent has not registered, leave it as **No parent linked yet**. Do not wait for a parent account.
6. Add the route and pickup/drop-off details if known. These can be added later in **Transport setup**.
7. Choose **Enroll Student** at the bottom of the form. The button stays visible even when transport details are open.
   - **You should see:** a success message with the new Student ID, and the student appears in the roster.
8. Give the family the Student ID and the same guardian mobile number saved on the record. They need both to request parent access.

### Add a driver and assign transport

1. Open **Users** and choose **Add User**.
2. Enter the driver's name, email, phone, and a temporary password; set the role to **Driver** and save.
3. Open **Buses** and add or check the bus. Open **Routes** and make sure the route and stops are saved.
4. Assign the driver and bus to the route/trip in the available bus or trip form. Save the assignment.
   - **You should see:** the driver's account in **Drivers** and the assigned route/trip when the driver signs in.
5. Give the driver their login details securely. Ask them to change a temporary password if your school process supports that.

### Review a parent request

1. Tell the parent to register only after the student appears in the roster.
2. Open **Sign-up requests** in the staff menu (page address `/approvals`).
3. Open the **Pending** list. Compare the request's name, email, student ID, relationship, and mobile number with the school's records.
4. If the details match and the parent has consented, choose **Approve**. If they do not match, choose **Reject** and contact the family to correct the school record or request.
   - **You should see:** the request status change. When approved, SafeRoad links the parent account to the student; the parent can then open **Bus updates**.
5. Use the other status filters to review **Approved**, **Rejected**, or **Suspended** requests. A rejected request can be reopened for review.

### Common problems

- **Student ID is missing:** Save the student first. SafeRoad creates the ID and shows it in the success message and roster. Share that ID with the family.
- **Parent says ID/mobile do not match:** Check the ID and the guardian mobile saved on the student record. Update the roster to the number the guardian gave the school, then ask the guardian to try again.
- **Request is missing:** Confirm the parent submitted **Send request**, then reload **Sign-up requests** and check the **Pending** filter. Confirm the parent used the right school ID and mobile.
- **Driver cannot see a route:** Check the driver's account is active and that a bus, route, and trip were assigned.
- **Save shows an error:** Read the message beside the form fields, correct those fields, and save again. If there is a server error, record the time and page and contact the SafeRoad system administrator.

### School staff checklist

- [ ] Student appears in the roster with a new ID and correct guardian mobile.
- [ ] Parent account is left blank when no parent has signed up yet.
- [ ] Driver account is active and has the correct bus, route, and trip assigned.
- [ ] Parent request was checked against the school record before approval.
- [ ] Approved parent can see the linked student; rejected or suspended access is not active.

---

## 3. Student and parent/guardian guide

### Before you start

- The school must first add the student to its SafeRoad roster. Ask the school office for the exact student ID/roll number it entered.
- Use the same Indian mobile number given to the school (10 digits, with or without `+91`). The school checks this number against the student record.
- Use a Google account you can access, plus the exact school ID and mobile number saved by the school. The school does not need to save your email first.
- A parent/guardian must agree to the school checking the ID and linking the account. The school must approve the request before bus details are shown.

### Request a parent account

1. Open the SafeRoad school website and choose **Create an account**. If you are already on the sign-in page, choose **Create an account** there.
2. Choose **Continue with Google** and select the Google account you want to use. You do not need the school to save your email first.
3. Enter the school student ID/roll number and the same mobile number saved by the school.
4. Enter your name and relationship to the student. SafeRoad checks the student ID and mobile number against the school record.
5. Read and tick the consent box.
6. Choose **Send request**.
   - **You should see:** **Waiting for school approval** and a **Pending** status. This means the request was sent; it does not mean the account has been approved yet.
7. Wait for the school to check the details. You may return to SafeRoad and sign in to check **Refresh status** on the account status page.
   - **You should see:** after approval, the app opens your parent **Bus updates** page. Your linked child appears there.
8. After approval, go to **Sign in**, enter your email and password (or choose **Continue with Google** for the same Google account), and open **Bus updates** or **Find my bus**.

### How to check enrollment and bus updates

- On the account status page, **Pending** means the school is reviewing the request; **Approved** means the student link is ready; **Rejected** means contact the school office; **Suspended** means ask the school office to review access.
- After approval, open **Bus updates** to see the linked student, route, bus, and boarding updates available from the school.
- Open **Find my bus** to view the latest bus location when a driver is sharing GPS. Location may be delayed if the bus phone has no signal or GPS permission.

### Fix the student enrollment error

The most likely reason is that the school has not added the student to SafeRoad yet, or the ID/mobile number in the request is different from the school record. A parent cannot create the school's student roster record.

1. Check that the school has enrolled the student in SafeRoad and ask staff to confirm the student ID and guardian mobile number. The school does not need to add your email.
2. Choose the Google account you used for your request, then enter the same ID and mobile number you gave the school. Try the number with 10 digits; adding `+91` is also accepted.
3. If the form says the ID and mobile do not match, contact the school office. Ask staff to check the student's ID and the guardian mobile in the roster. After they correct it, submit the request again.
4. If you see **Email is already registered**, go to **Sign in** and choose **Forgot password?**. Use the same Google account if you originally registered with Google.
5. If the status is **Pending**, do not create another account. Ask the school to open **Sign-up requests** and review your request.
6. If the status is **Rejected** or **Suspended**, contact the school office and give them the student ID and registration email. Do not send your password.
7. If the website says a sign-in method is not enabled, reload the sign-in page and try again. SafeRoad's Firebase project currently has **Email/Password** and **Google** sign-in enabled. If the message continues, report it to the SafeRoad administrator.

When asking the school for help, provide the student's ID, your registration email, your mobile number, the exact error text, and when it happened. Do not share your password or a sign-in code.

### Parent/guardian checklist

- [ ] The school confirmed the student is already on the SafeRoad roster.
- [ ] I used the exact ID and school-saved mobile number.
- [ ] I sent the request and can see **Pending**.
- [ ] The school approved the request.
- [ ] I can sign in and see the correct child under **Bus updates**.

---

## QA check of the enrollment path

The school roster allows a student to be created before a parent account exists. Automated API tests cover this full path: staff enrolls the student, a parent requests access using the matching ID/mobile, staff approves the request, and the parent overview shows the student. The server suite currently has 18 passing tests, and the client production build succeeds. These checks do not replace a live browser test with the school's Firebase settings.

Email/Password and Google sign-in are enabled in the Firebase project. If users already have the sign-in page open, ask them to reload it before retrying. Do not use real family records for testing; automated tests use separate made-up test records.
