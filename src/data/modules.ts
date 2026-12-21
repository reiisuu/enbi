import type { QuizQuestion } from "../lib/academy.ts";
import type { PresetId } from "./funds.ts";

export interface Resource {
  label: string;
  url: string;
  org: "BSP" | "Pag-IBIG" | "PSE";
}

export type WidgetId = "ev-calculator" | "emergency-fund" | "diversify-demo";
export type ModuleIcon = "dice" | "shield" | "layers";

export interface Lesson {
  id: string;
  title: string;
  body: string[];
  keyIdea: string;
  widget?: WidgetId;
}

export interface Module {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  level: "Beginner" | "Intermediate";
  minutes: number;
  icon: ModuleIcon;
  lessons: Lesson[];
  quiz: QuizQuestion[];
  resources: Resource[];
  presetId: PresetId;
}

export const MODULES: readonly Module[] = [
  {
    id: "expected-value",
    number: 1,
    title: "Expected Value: Betting vs. Investing",
    subtitle: "Learn the one number that explains why the house always wins and why patient investors tend to grow.",
    level: "Beginner",
    minutes: 8,
    icon: "dice",
    lessons: [
      {
        id: "what-is-ev",
        title: "What Expected Value Means",
        body: [
          "Expected value is the average result you would get if you made the same choice many times.",
          "It does not predict a single try. One bet can win and one month in the market can lose. Expected value describes what happens over hundreds of tries.",
          "The formula is simple: multiply the chance of winning by the amount won, then subtract the chance of losing multiplied by the amount lost.",
        ],
        keyIdea: "Expected value tells you which way the long run leans, even when a single result is luck.",
      },
      {
        id: "house-edge",
        title: "How the House Always Wins",
        body: [
          "Suppose you bet ₱100 on an even-money game that you win 47% of the time. Your expected value is 0.47 × ₱100 − 0.53 × ₱100, which is −₱6 per bet.",
          "Six pesos sounds small. Over 100 bets, you should expect to lose about ₱600. The more often you play, the closer your results get to that average.",
          "This gap is called the house edge. Every casino game and betting app builds one in, which is how the operator earns money from players.",
        ],
        keyIdea: "A small house edge turns into a large, predictable loss when you keep playing.",
        widget: "ev-calculator",
      },
      {
        id: "investing-flips",
        title: "Why Investing Flips the Odds",
        body: [
          "When you invest in a business or a fund, your money helps produce something: products, rent, or interest. That is why the long-run average points up.",
          "Invest ₱100 at an illustrative 6% a year and you expect about ₱106 after one year. Prices still swing from month to month, and some years are negative.",
          "The key difference is direction. Betting has a negative expected value for players. Diversified, long-term investing has a positive one.",
        ],
        keyIdea: "Investing puts the long-run average on your side instead of the house's side.",
      },
      {
        id: "bets-to-assets",
        title: "Turning Bets Into Assets",
        body: [
          "A ₱100 weekly bet costs ₱5,200 a year. With a 6% house edge, the expected loss is about ₱312 every year, and it never builds anything for you.",
          "The same ₱100 a week, invested at an illustrative 6% a year, grows to more than ₱29,000 after five years.",
          "You do not need to be rich to start. You need a plan, patience, and the habit of moving money from bets to assets on every payday.",
        ],
        keyIdea: "The same small habit can either drain your money or grow it. The difference is expected value.",
      },
    ],
    quiz: [
      {
        id: "ev-q1",
        prompt: "What does expected value describe?",
        choices: [
          "The result of your next single bet",
          "The average result if you repeat a choice many times",
          "The biggest prize you can win",
        ],
        answer: 1,
        explanation: "Expected value is the long-run average, not a prediction of one result.",
      },
      {
        id: "ev-q2",
        prompt: "You bet ₱100 on an even-money game you win 47% of the time. What is the expected value per bet?",
        choices: ["+₱6", "₱0", "−₱6"],
        answer: 2,
        explanation: "0.47 × ₱100 − 0.53 × ₱100 = −₱6. The player loses six pesos per bet on average.",
      },
      {
        id: "ev-q3",
        prompt: "Why does diversified, long-term investing tend to grow?",
        choices: [
          "Businesses and funds produce income, so the long-run average points up",
          "Prices never go down",
          "The house edge works in favor of investors",
        ],
        answer: 0,
        explanation: "Investments are backed by real income. Prices still fall at times, but the long-run average is positive.",
      },
    ],
    resources: [
      {
        label: "BSP Financial Education Modules (Module 4: Basics of Investing)",
        url: "https://www.bsp.gov.ph/Pages/InclusiveFinance/FinancialEducationLearningModules.aspx",
        org: "BSP",
      },
      {
        label: "BSP Economic and Financial Education",
        url: "https://www.bsp.gov.ph/Pages/InclusiveFinance/EconomicFinancialEducation.aspx",
        org: "BSP",
      },
    ],
    presetId: "ev-basics",
  },
  {
    id: "emergency-fund",
    number: 2,
    title: "Emergency Fund and Safe Yield",
    subtitle: "Build a cushion for surprises first, then put long-term savings to work in steady programs like Pag-IBIG MP2.",
    level: "Beginner",
    minutes: 7,
    icon: "shield",
    lessons: [
      {
        id: "why-cushion",
        title: "Why You Need a Cushion",
        body: [
          "Emergencies are not rare. A hospital visit, a lost job, or a typhoon repair can cost more than a month's pay.",
          "Without savings, many people borrow at high interest or sell investments at a bad time. An emergency fund prevents both.",
          "Keep this money somewhere safe and easy to withdraw, such as a bank savings account. It is not meant to earn high returns.",
        ],
        keyIdea: "An emergency fund protects your investments from being sold at the worst possible time.",
      },
      {
        id: "how-big",
        title: "How Big Should It Be?",
        body: [
          "A common guide is three to six months of essential expenses: rent, food, transport, utilities, and loan payments.",
          "Start smaller if you need to. Even one month of expenses gives you breathing room, and you can build from there on every payday.",
          "Use the calculator below to see your target and how long it takes to reach it.",
        ],
        keyIdea: "Aim for three to six months of essential expenses, and build it one payday at a time.",
        widget: "emergency-fund",
      },
      {
        id: "meet-mp2",
        title: "Meet Pag-IBIG MP2",
        body: [
          "MP2 is a voluntary five-year savings program from Pag-IBIG Fund. You can start with ₱500, and its dividends are tax-free.",
          "MP2 dividends have historically been higher than regular Pag-IBIG savings, but the rate changes every year and is not guaranteed.",
          "Because the money is locked for five years, MP2 is for savings beyond your emergency fund, not a replacement for it.",
        ],
        keyIdea: "MP2 suits money you will not need for at least five years.",
      },
      {
        id: "mp2-rules",
        title: "Rules to Remember",
        body: [
          "If you withdraw before five years without a qualifying reason, you lose 50% of the dividends you earned.",
          "Qualifying reasons include serious illness, permanent disability, and some other cases listed by Pag-IBIG. Always check the official rules before you enroll.",
          "The safest order is simple: emergency fund first, then long-term savings like MP2, then higher-risk investments.",
        ],
        keyIdea: "Withdrawing early from MP2 costs half of your dividends, so only commit money you can leave alone.",
      },
    ],
    quiz: [
      {
        id: "ef-q1",
        prompt: "How large should an emergency fund usually be?",
        choices: ["One week of expenses", "Three to six months of essential expenses", "Two years of salary"],
        answer: 1,
        explanation: "Three to six months of essential expenses covers most surprises without locking up too much cash.",
      },
      {
        id: "ef-q2",
        prompt: "What happens if you withdraw from MP2 early without a qualifying reason?",
        choices: ["Nothing", "You lose all of your savings", "You lose 50% of the dividends earned"],
        answer: 2,
        explanation: "Your savings are returned, but half of the dividends earned are forfeited.",
      },
      {
        id: "ef-q3",
        prompt: "Where should an emergency fund be kept?",
        choices: [
          "In a safe account you can withdraw from any time",
          "In a single volatile stock",
          "In a five-year locked program",
        ],
        answer: 0,
        explanation: "Emergency money must be safe and available immediately.",
      },
    ],
    resources: [
      { label: "Pag-IBIG Fund: MP2 Savings", url: "https://www.pagibigfund.gov.ph/member_savings_mp2.html", org: "Pag-IBIG" },
      {
        label: "Virtual Pag-IBIG: MP2 Enrollment",
        url: "https://www.pagibigfundservices.com/virtualpagibig/MP2Enrollment.aspx",
        org: "Pag-IBIG",
      },
      {
        label: "BSP Financial Education Modules (Module 2: Saving and Budgeting)",
        url: "https://www.bsp.gov.ph/Pages/InclusiveFinance/FinancialEducationLearningModules.aspx",
        org: "BSP",
      },
    ],
    presetId: "safe-saver",
  },
  {
    id: "diversification",
    number: 3,
    title: "Diversification: REITs and Index Funds",
    subtitle: "Spread your money across many properties and companies so that one bad day cannot sink your plan.",
    level: "Intermediate",
    minutes: 9,
    icon: "layers",
    lessons: [
      {
        id: "one-basket",
        title: "One Basket Is Risky",
        body: [
          "If all of your money is in one company, a single bad headline can wipe out a large part of your savings.",
          "Diversification means owning many different investments so that a loss in one is softened by the others.",
          "It does not guarantee profits. It lowers the chance that one mistake or one piece of bad luck ruins everything.",
        ],
        keyIdea: "Diversification limits the damage any single investment can do.",
        widget: "diversify-demo",
      },
      {
        id: "what-is-reit",
        title: "What a REIT Is",
        body: [
          "A REIT, or real estate investment trust, owns income-producing property such as offices, malls, and warehouses.",
          "REITs must pay out most of their income to investors as dividends, so they suit people who want regular cash flow.",
          "Buying REIT shares on the PSE lets you own a slice of many buildings without buying a whole property.",
        ],
        keyIdea: "A REIT lets you earn rental income from many properties with a small amount of money.",
      },
      {
        id: "what-is-index",
        title: "What an Index Fund Is",
        body: [
          "An index fund buys every company in an index, such as the 30 companies in the PSEi, in the same proportions.",
          "You do not need to pick winners. You own the whole market, so you get the market's average result at a low cost.",
          "Many beginners start with an index fund because it is simple, diversified, and easy to add to on every payday.",
        ],
        keyIdea: "An index fund gives you the whole market in one purchase.",
      },
      {
        id: "smoother-ride",
        title: "Mixing for a Smoother Ride",
        body: [
          "Combining safe savings, dividend payers, and an index fund smooths out the ride when one of them has a bad month.",
          "In the Enbi Market, buy Safe Saver, Dividend Builder, and Growth Index: Dividend Builder and Growth Index can move on shared news headlines, while Safe Saver stays steady and only reacts to its yearly MP2 dividend headline.",
          "Stay invested for years, not weeks. Diversification works best when you give it time.",
        ],
        keyIdea: "A mix of different investments lowers risk, but it works best over many years.",
      },
    ],
    quiz: [
      {
        id: "dv-q1",
        prompt: "What is the main goal of diversification?",
        choices: [
          "To guarantee a profit",
          "To limit the damage any single investment can do",
          "To find the one stock that will rise the most",
        ],
        answer: 1,
        explanation: "Diversification lowers risk. It does not guarantee profits.",
      },
      {
        id: "dv-q2",
        prompt: "What does a REIT own?",
        choices: ["Income-producing property", "Government bonds only", "Lottery tickets"],
        answer: 0,
        explanation: "REITs own properties such as offices and malls and pay most of their income as dividends.",
      },
      {
        id: "dv-q3",
        prompt: "What does a PSEi index fund hold?",
        choices: ["Only one large company", "Every company in the PSEi", "Foreign currencies"],
        answer: 1,
        explanation: "An index fund owns every company in its index, so you get the market's average result.",
      },
    ],
    resources: [
      { label: "PSE Academy: Free Investor Education", url: "https://www.pseacademy.com.ph/", org: "PSE" },
      { label: "About PSE Academy", url: "https://www.pseacademy.com.ph/about-us/", org: "PSE" },
    ],
    presetId: "diversified",
  },
];

export function moduleById(id: string): Module | null {
  return MODULES.find((module) => module.id === id) ?? null;
}
