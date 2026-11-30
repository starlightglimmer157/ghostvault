export interface SampleContract {
  id: string;
  name: string;
  type: 'rental' | 'internship' | 'loan';
  content: string;
}

export const sampleContracts: SampleContract[] = [
  {
    id: 'sample-rental-lease',
    name: 'Sample Rental Lease',
    type: 'rental',
    content: `RESIDENTIAL LEASE AGREEMENT

This Residential Lease Agreement ("Agreement") is entered into as of March 1, 2025, by and between Parkview Properties LLC, a Massachusetts limited liability company with its principal place of business at 220 Boylston Street, Suite 400, Boston, MA 02116 ("Landlord"), and Sarah Mitchell, an individual residing at 48 Elm Street, Apartment 3B, Somerville, MA 02143 ("Tenant").

TENANT INFORMATION
Full Name: Sarah Mitchell
Date of Birth: April 14, 1990
Social Security Number: 123-45-6789
Email Address: sarah.mitchell.1990@gmail.com
Phone Number: (617) 555-3421
Bank Account Number: ACC-98765432

1. PREMISES
Landlord hereby leases to Tenant the residential dwelling located at 48 Elm Street, Apartment 3B, Somerville, MA 02143 ("Premises"), for use as a private residence only.

2. TERM
The initial lease term shall commence on March 1, 2025, and shall expire on February 28, 2026 ("Initial Term"). Notwithstanding the foregoing, THIS LEASE SHALL AUTOMATICALLY RENEW FOR SUCCESSIVE ONE-YEAR TERMS UNLESS TENANT PROVIDES WRITTEN NOTICE OF TERMINATION NO FEWER THAN NINETY (90) DAYS PRIOR TO THE END OF THE THEN-CURRENT TERM. Failure to provide such notice shall obligate Tenant to an additional full year of tenancy and all associated rental obligations, regardless of Tenant's intent to vacate.

3. RENT
Tenant agrees to pay monthly rent of Two Thousand Three Hundred Dollars ($2,300.00), due on the first day of each calendar month. Rent received after the fifth (5th) day of the month shall incur a late fee of Seventy-Five Dollars ($75.00). Additionally, a per-diem penalty of Ten Dollars ($10.00) per day shall accrue for every calendar day thereafter until the full balance, including all accumulated late fees, is received in cleared funds by Landlord. Landlord reserves the right to report chronic late payment to credit reporting agencies.

4. MAINTENANCE AND REPAIRS
Tenant shall be solely responsible for all repairs, maintenance, and replacements where the cost of such repair does not exceed Five Hundred Dollars ($500.00), including but not limited to: plumbing fixtures, appliance malfunctions, pest control, window hardware, door locks, and any damage caused by Tenant's guests or invitees. Landlord shall have no obligation to reimburse Tenant for any such costs. For repairs exceeding $500.00, Tenant must submit a written maintenance request; Landlord's response time is not guaranteed.

5. SECURITY DEPOSIT
Tenant has deposited Four Thousand Six Hundred Dollars ($4,600.00) as a security deposit, held by Landlord without interest. Deductions may be made for unpaid rent, damages beyond normal wear and tear, and unreturned keys.

6. GOVERNING LAW
This Agreement shall be governed by the laws of the Commonwealth of Massachusetts.

Landlord: Parkview Properties LLC
By: _____________________________ Date: _____________

Tenant: Sarah Mitchell _____________________________ Date: _____________`,
  },
  {
    id: 'sample-internship-offer',
    name: 'Sample Internship Offer',
    type: 'internship',
    content: `INTERNSHIP OFFER LETTER

TechVenture Solutions Inc.
1400 W. Fulton Market, Floor 7
Chicago, IL 60607

March 15, 2025

Marcus Johnson
2211 N. Clark Street, Apt 12
Chicago, IL 60614

Dear Marcus,

We are pleased to extend this offer of an unpaid internship at TechVenture Solutions Inc. ("Company") for the position of Software Engineering Intern. Your internship is expected to run from June 2, 2025 through August 29, 2025.

INTERN INFORMATION
Full Name: Marcus Johnson
Email Address: marcus.j.2024@outlook.com
Phone Number: (312) 555-9087
Tax Identification Number: 987-65-4321

COMPENSATION
This is an unpaid internship position. You will receive academic credit facilitated through your institution, subject to your institution's approval. The Company will reimburse pre-approved business travel expenses.

HOURS AND AVAILABILITY
Your standard schedule will be Monday through Friday, 9:00 AM to 5:00 PM. By accepting this offer, you acknowledge and agree that the Company may require you to perform reasonable additional hours beyond the standard schedule as business needs dictate. Such additional hours shall be considered part of your internship commitment and are not compensable. You agree that "reasonable additional hours" may include evenings, weekends, and participation in product launch events or client presentations.

INTELLECTUAL PROPERTY ASSIGNMENT
You hereby irrevocably assign to TechVenture Solutions Inc. all rights, title, and interest in and to any and all inventions, discoveries, developments, improvements, software, designs, processes, works of authorship, and other intellectual property (collectively, "Inventions") that you conceive, create, or reduce to practice during your internship. This assignment expressly applies to any Inventions developed on your own time, using your own equipment, and unrelated to the Company's current or reasonably anticipated business activities, to the fullest extent permitted by applicable law. You waive all moral rights in such Inventions.

NON-COMPETE AGREEMENT
For a period of twelve (12) months following the conclusion of your internship, you agree not to directly or indirectly engage in, own, manage, operate, consult for, or be employed by any business that competes with TechVenture Solutions Inc. within a fifty (50) mile radius of the Company's principal office in Chicago, IL. This restriction applies regardless of whether your internship was paid or unpaid.

CONFIDENTIALITY
You agree to maintain in strictest confidence all proprietary, business, technical, financial, and customer information belonging to the Company, both during and after the term of this internship.

Please sign and return this letter by April 1, 2025, to confirm your acceptance.

Sincerely,
Jennifer Park
Director of Talent Acquisition
TechVenture Solutions Inc.

Accepted by: Marcus Johnson _____________________________ Date: _____________`,
  },
  {
    id: 'sample-personal-loan',
    name: 'Sample Personal Loan',
    type: 'loan',
    content: `PERSONAL LOAN AGREEMENT

This Personal Loan Agreement ("Agreement") is entered into as of April 1, 2025, by and between FirstChoice Financial LLC, a Delaware limited liability company with offices at 3800 N. Brickell Avenue, Suite 500, Miami, FL 33131 ("Lender"), and Elena Rodriguez, an individual residing at 712 SW 8th Street, Miami, FL 33130 ("Borrower").

BORROWER INFORMATION
Full Name: Elena Rodriguez
Email Address: elena.rodriguez.home@gmail.com
Phone Number: (305) 555-6142
Loan Account Number: LN-20264471839

1. LOAN AMOUNT AND DISBURSEMENT
Lender agrees to loan Borrower the principal sum of Twenty-Five Thousand Dollars ($25,000.00) ("Principal"), to be disbursed in a single lump sum to Borrower's designated account within three (3) business days of execution of this Agreement.

2. INTEREST RATE — VARIABLE
The initial interest rate is Eight and One-Half Percent (8.5%) per annum. THIS RATE IS VARIABLE AND SUBJECT TO CHANGE. Lender reserves the right to increase the interest rate at any time upon fifteen (15) days' written notice to Borrower at the address on file. Notice delivered by email to elena.rodriguez.home@gmail.com shall constitute valid written notice. The adjusted rate shall apply to the entire outstanding balance from the effective date of the change. Borrower shall have no right to prepay the increased rate without penalty (see Section 4).

3. REPAYMENT TERM AND BALLOON PAYMENT
Borrower shall make sixty (60) consecutive monthly installments beginning May 1, 2025. The monthly installment amount is calculated on a twenty-year amortization schedule; however, ALL REMAINING OUTSTANDING PRINCIPAL AND ACCRUED INTEREST SHALL BE DUE AND PAYABLE IN FULL ON THE SIXTIETH (60TH) PAYMENT DATE ("Balloon Payment"). Borrower acknowledges that the monthly installments are not sufficient to fully amortize the loan within the five-year term, and that a substantial lump-sum Balloon Payment will be required at maturity. Failure to remit the Balloon Payment when due shall constitute an immediate event of default.

4. PREPAYMENT PENALTY
Borrower may prepay any portion of the outstanding Principal at any time; however, any prepayment shall be subject to a prepayment penalty equal to Three Percent (3%) of the remaining outstanding balance at the time of prepayment. This penalty applies regardless of the reason for prepayment, including refinancing or sale of collateral.

5. DEFAULT AND ACCELERATION
In the event of default, including failure to make any installment within ten (10) days of its due date, Lender may declare the entire unpaid balance, plus all accrued interest, fees, and penalties, immediately due and payable. Borrower shall be responsible for all costs of collection, including reasonable attorneys' fees.

6. GOVERNING LAW
This Agreement shall be governed by the laws of the State of Florida without regard to conflict-of-law principles.

Lender: FirstChoice Financial LLC
By: _____________________________ Date: _____________

Borrower: Elena Rodriguez _____________________________ Date: _____________`,
  },
];
