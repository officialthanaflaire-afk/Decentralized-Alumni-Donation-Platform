# 🎓 Decentralized Alumni Donation Platform

Welcome to a transparent and decentralized platform for alumni donations built on the Stacks blockchain using Clarity smart contracts. This project ensures that alumni donations are securely collected, transparently allocated, and verifiably spent, fostering trust between donors and educational institutions.

## ✨ Features

- 💸 **Secure Donations**: Alumni can donate STX (Stacks' native token) to their institution.
- 🗳️ **Decentralized Voting**: Alumni can vote on proposed projects to influence fund allocation.
- 📊 **Transparent Fund Tracking**: Track every donation and its usage on the blockchain.
- 🔍 **Immutable Reporting**: Institutions report fund usage immutably for donor verification.
- 🔐 **Access Control**: Only authorized parties (e.g., institution admins, alumni) can perform specific actions.
- 🛡️ **Fraud Prevention**: Prevent unauthorized withdrawals and ensure funds are used as approved.
- 📈 **Donation Analytics**: View donation history and fund allocation statistics.

## 🛠 How It Works

**For Alumni (Donors)**

- Register as an alumni donor with `alumni-registry.clar`.
- Donate STX to the institution using `donation-manager.clar`.
- Vote on proposed projects via `voting-system.clar`.
- Track fund usage and verify reports using `fund-tracker.clar` and `reporting-system.clar`.

**For Institutions**

- Register as an authorized institution admin with `institution-registry.clar`.
- Propose projects for funding via `project-proposal.clar`.
- Allocate funds to approved projects using `fund-allocator.clar`.
- Submit immutable reports on fund usage through `reporting-system.clar`.

**For Verifiers**

- Query donation details, project statuses, and fund usage reports using `fund-tracker.clar`.
- Verify the authenticity of reports and fund allocation via `reporting-system.clar`.

## 📜 Smart Contracts

The platform consists of 8 Clarity smart contracts, each handling a specific aspect of the donation and fund management process:

1. **alumni-registry.clar**: Manages alumni registration and verification.
2. **institution-registry.clar**: Registers and authenticates institution administrators.
3. **donation-manager.clar**: Handles STX donations from alumni to the institution.
4. **project-proposal.clar**: Allows institutions to propose projects for funding.
5. **voting-system.clar**: Enables alumni to vote on proposed projects.
6. **fund-allocator.clar**: Allocates donated funds to approved projects.
7. **fund-tracker.clar**: Tracks donations and fund usage transparently.
8. **reporting-system.clar**: Records immutable reports on fund usage.

### Example Contract: donation-manager.clar

```clarity
(define-data-var total-donations uint u0)
(define-map donations { donor: principal } { amount: uint, timestamp: uint })

(define-public (donate (amount uint))
  (let ((donor tx-sender))
    (begin
      (try! (stx-transfer? amount donor (as-contract tx-sender)))
      (map-set donations { donor: donor } { amount: amount, timestamp: block-height })
      (var-set total-donations (+ (var-get total-donations) amount))
      (ok true)
    )
  )
)

(define-read-only (get-donation (donor principal))
  (map-get? donations { donor: donor })
)

(define-read-only (get-total-donations)
  (var-get total-donations)
)
```

## 🚀 Getting Started

1. **Deploy Contracts**: Deploy the 8 smart contracts on the Stacks blockchain using the Clarity development environment.
2. **Register Alumni and Admins**: Use `alumni-registry.clar` and `institution-registry.clar` to onboard users.
3. **Donate**: Alumni can send STX using `donation-manager.clar`.
4. **Propose Projects**: Institutions propose projects via `project-proposal.clar`.
5. **Vote**: Alumni vote on proposals using `voting-system.clar`.
6. **Allocate Funds**: Approved projects receive funds through `fund-allocator.clar`.
7. **Track and Verify**: Use `fund-tracker.clar` and `reporting-system.clar` to monitor and verify fund usage.

## 🛡️ Security Considerations

- **Access Control**: Only registered alumni can donate and vote; only authorized admins can propose projects and allocate funds.
- **Transparency**: All transactions and reports are recorded on the blockchain, ensuring immutability.
- **Fraud Prevention**: Funds can only be allocated to projects approved by alumni votes, and withdrawals are restricted to authorized addresses.

## 📚 Future Enhancements

- Add support for recurring donations.
- Integrate with off-chain dashboards for better user experience.
- Enable multi-signature approvals for large fund allocations.
