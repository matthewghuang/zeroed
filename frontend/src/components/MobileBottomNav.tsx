import type { Ref } from "react";
import { Link } from "react-router-dom";

interface MobileBottomNavProps {
  isHomeActive: boolean;
  onGoHome: () => void;
  onAddExpense: () => void;
  addExpenseButtonRef?: Ref<HTMLButtonElement>;
  onAddPayment?: (trigger: HTMLButtonElement) => void;
}

function MobileBottomNav({
  isHomeActive,
  onGoHome,
  onAddExpense,
  addExpenseButtonRef,
  onAddPayment,
}: MobileBottomNavProps) {
  return (
    <nav aria-label="Mobile navigation" className="mobile-bottom-nav border-top border-black">
      <Link
        to="/groups"
        aria-current={isHomeActive ? "page" : undefined}
        onClick={onGoHome}
        className={`mobile-bottom-nav-item ${isHomeActive ? "is-active" : ""}`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
        <span>Home</span>
      </Link>

      <button
        ref={addExpenseButtonRef}
        type="button"
        onClick={onAddExpense}
        className="mobile-bottom-nav-item"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
        <span>Add Expense</span>
      </button>

      <button type="button" className="mobile-bottom-nav-item" onClick={(event) => onAddPayment?.(event.currentTarget)}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M7 7h12l-3-3" />
          <path d="M17 17H5l3 3" />
        </svg>
        <span>Add Payment</span>
      </button>
    </nav>
  );
}

export default MobileBottomNav;
