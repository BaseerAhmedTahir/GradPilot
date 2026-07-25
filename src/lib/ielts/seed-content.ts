import type { AnswerKey, IeltsPrompt } from "./content";

/**
 * Original practice content shipped with the app (test content policy: no
 * published exam material — everything here was written for GradPilot).
 * Fixed UUIDs make seeding idempotent via ON CONFLICT DO NOTHING.
 */

export interface SeedQuestion {
  id: string;
  section: "reading" | "listening" | "writing" | "speaking";
  type: string;
  prompt: IeltsPrompt;
  answerKey: AnswerKey | null;
  difficulty: number;
}

export const SEED_QUESTIONS: SeedQuestion[] = [
  /* ---------------------------------------------------------------- */
  /* Reading — one Academic-style passage, 8 items                     */
  /* ---------------------------------------------------------------- */
  {
    id: "1e175000-0000-4000-8000-000000000001",
    section: "reading",
    type: "passage_set",
    difficulty: 3,
    prompt: {
      skill: "reading",
      title: "The Quiet Rise of Urban Beekeeping",
      minutes: 15,
      passage: [
        "When Margit Olsen installed two beehives on the roof of a Copenhagen office block in 2009, her landlord assumed the experiment would last a single summer. Fifteen years later, the same rooftop supports eleven hives, and the building's tenants collect honey as part of their lease agreement. Olsen's project was an early example of what has become a quietly persistent movement: beekeeping in the middle of large cities.",
        "The appeal is not primarily commercial. A well-managed urban hive may produce twenty kilograms of honey in a good year, worth far less than the time spent maintaining it. Instead, most city beekeepers describe their motivation as a mixture of curiosity, environmental concern and what one Berlin keeper calls 'a repair of attention' — the discipline of noticing weather, flowering times and the behaviour of a colony that cannot be hurried.",
        "Counter-intuitively, cities can be good habitats for honey bees. Urban areas are typically two to three degrees warmer than the surrounding countryside, extending the foraging season at both ends. Parks, railway embankments, balconies and cemeteries offer a diversity of flowering plants that intensively farmed land often lacks. A study of hive weights in four European capitals found that city colonies gained weight faster in spring than rural control colonies in three of the four years measured.",
        "There are, however, genuine concerns. Some ecologists argue that a fashion for honey bees can crowd out the wild pollinators that cities also host — solitary bees, hoverflies and bumblebees — which compete for the same nectar but attract far less public affection. In Paris, where hive density in some districts exceeds ten per square kilometre, researchers recorded measurably lower visit rates by wild bees to flowers within range of large apiaries. The lesson, they suggest, is not that urban beekeeping is harmful, but that its growth should be planned with the whole pollinator community in mind.",
        "City authorities have begun to respond. Several municipalities now require new hives to be registered, and a few cap the number permitted per district. Others have shifted their support from beekeeping itself towards planting: London's 'nectar corridor' programme, for instance, funds flower-rich verges rather than hives, on the grounds that food, not housing, is the scarce resource for pollinators. Olsen, for her part, approves. 'The bees were never the point,' she says. 'The point was to make people look after the place they live in.'",
      ].join("\n\n"),
      items: [
        {
          type: "tfng",
          id: "r1",
          text: "Margit Olsen's landlord expected her beekeeping project to be short-lived.",
        },
        {
          type: "tfng",
          id: "r2",
          text: "Most urban beekeepers keep hives mainly to earn money from honey.",
        },
        {
          type: "tfng",
          id: "r3",
          text: "The hive-weight study found that city colonies gained weight faster than rural ones in every year measured.",
        },
        {
          type: "tfng",
          id: "r4",
          text: "Wild pollinators receive more public sympathy than honey bees.",
        },
        {
          type: "mcq",
          id: "r5",
          text: "Why can cities be favourable habitats for honey bees?",
          options: [
            "Urban warmth lengthens the foraging season and plantings are diverse",
            "There are fewer diseases in cities than in the countryside",
            "City honey commands higher prices",
            "Wild pollinators are absent from urban areas",
          ],
        },
        {
          type: "mcq",
          id: "r6",
          text: "What does London's 'nectar corridor' programme fund?",
          options: [
            "Registration of new hives",
            "Flower-rich roadside planting",
            "Rooftop apiaries",
            "Research into hive density",
          ],
        },
        {
          type: "gap",
          id: "r7",
          text: "One Berlin beekeeper describes the hobby as 'a repair of ___'.",
          wordLimit: "ONE WORD ONLY",
        },
        {
          type: "gap",
          id: "r8",
          text: "In some Paris districts there are more than ___ hives per square kilometre.",
          wordLimit: "A NUMBER",
        },
      ],
    },
    answerKey: {
      r1: ["true"],
      r2: ["false"],
      r3: ["false"],
      r4: ["false"],
      r5: ["0"],
      r6: ["1"],
      r7: ["attention"],
      r8: ["10", "ten"],
    },
  },

  /* ---------------------------------------------------------------- */
  /* Listening — scripted enquiry dialogue, 6 items                    */
  /* ---------------------------------------------------------------- */
  {
    id: "1e175000-0000-4000-8000-000000000002",
    section: "listening",
    type: "transcript_set",
    difficulty: 2,
    prompt: {
      skill: "listening",
      title: "Enquiry: City Sports Centre membership",
      minutes: 8,
      transcript: [
        "RECEPTIONIST: Good morning, City Sports Centre, Dana speaking. How can I help?",
        "CALLER: Oh hello. I've just moved to the area and I'd like to ask about membership.",
        "RECEPTIONIST: Of course. Could I take your name first?",
        "CALLER: It's Tomas Brandt. That's B-R-A-N-D-T.",
        "RECEPTIONIST: Thank you. So, we have three options: peak, off-peak, and weekend-only. Peak membership is forty-two pounds a month and gives you access at any time we're open.",
        "CALLER: And the off-peak one?",
        "RECEPTIONIST: Off-peak is twenty-eight pounds a month. That covers weekdays from nine in the morning until four in the afternoon, so it suits people who can come during the day.",
        "CALLER: I work from home on Mondays and Fridays, so that could work. Is the pool included?",
        "RECEPTIONIST: The pool is included in every membership, yes. The only extras are the climbing wall, which is a five-pound session fee, and personal training.",
        "CALLER: Fine. And is there a joining fee?",
        "RECEPTIONIST: There is — it's twenty pounds, but we waive it if you sign up before the end of March.",
        "CALLER: Good timing, then. One last thing — where exactly are you? I know Riverside Road, but not the number.",
        "RECEPTIONIST: We're at number one hundred and fifteen Riverside Road, just after the footbridge. There's a small car park behind the building.",
        "CALLER: Perfect. I'll come by on Friday morning. Thanks, Dana.",
        "RECEPTIONIST: See you then. Bye.",
      ].join("\n"),
      items: [
        {
          type: "gap",
          id: "l1",
          text: "Caller's surname: ___",
          wordLimit: "ONE WORD ONLY",
        },
        {
          type: "gap",
          id: "l2",
          text: "Off-peak membership costs £___ per month.",
          wordLimit: "A NUMBER",
        },
        {
          type: "gap",
          id: "l3",
          text: "Off-peak hours: weekdays from 9 a.m. until ___ p.m.",
          wordLimit: "A NUMBER",
        },
        {
          type: "mcq",
          id: "l4",
          text: "Which facility costs extra per session?",
          options: ["The pool", "The climbing wall", "The gym"],
        },
        {
          type: "gap",
          id: "l5",
          text: "The joining fee is waived for sign-ups before the end of ___.",
          wordLimit: "ONE WORD ONLY",
        },
        {
          type: "gap",
          id: "l6",
          text: "Address: ___ Riverside Road.",
          wordLimit: "A NUMBER",
        },
      ],
    },
    answerKey: {
      l1: ["brandt"],
      l2: ["28", "twenty-eight", "twenty eight"],
      l3: ["4", "four"],
      l4: ["1"],
      l5: ["march"],
      l6: ["115", "one hundred and fifteen"],
    },
  },

  /* ---------------------------------------------------------------- */
  /* Writing                                                           */
  /* ---------------------------------------------------------------- */
  {
    id: "1e175000-0000-4000-8000-000000000003",
    section: "writing",
    type: "task1",
    difficulty: 3,
    prompt: {
      skill: "writing",
      task: 1,
      title: "Library visits by age group",
      minutes: 20,
      minWords: 150,
      instruction:
        "The table below shows the average number of visits per person to public libraries in one European country, by age group, in 2004 and 2024. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
      data: [
        "Average library visits per person per year",
        "Age group   | 2004 | 2024",
        "Under 18    | 14   | 9",
        "18–34       | 11   | 5",
        "35–59       | 8    | 6",
        "60 and over | 6    | 12",
      ].join("\n"),
    },
    answerKey: null,
  },
  {
    id: "1e175000-0000-4000-8000-000000000004",
    section: "writing",
    type: "task2",
    difficulty: 3,
    prompt: {
      skill: "writing",
      task: 2,
      title: "Remote work and cities",
      minutes: 40,
      minWords: 250,
      instruction:
        "Some people believe that the growth of working from home will make city centres less important, while others think cities will simply change their purpose. Discuss both these views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience.",
    },
    answerKey: null,
  },

  /* ---------------------------------------------------------------- */
  /* Speaking                                                          */
  /* ---------------------------------------------------------------- */
  {
    id: "1e175000-0000-4000-8000-000000000005",
    section: "speaking",
    type: "part1",
    difficulty: 2,
    prompt: {
      skill: "speaking",
      part: 1,
      title: "Daily routine",
      speakSeconds: 240,
      questions: [
        "What part of your day do you enjoy most?",
        "Has your daily routine changed much in the last few years?",
        "Do you prefer to plan your day in advance or decide as you go?",
        "Is there anything you would like to add to your daily routine?",
      ],
    },
    answerKey: null,
  },
  {
    id: "1e175000-0000-4000-8000-000000000006",
    section: "speaking",
    type: "part2",
    difficulty: 3,
    prompt: {
      skill: "speaking",
      part: 2,
      title: "Describe a place where you like to study or work.",
      prepSeconds: 60,
      speakSeconds: 120,
      questions: [
        "where it is",
        "what it looks like",
        "how often you go there",
        "and explain why it suits you better than other places.",
      ],
    },
    answerKey: null,
  },
  {
    id: "1e175000-0000-4000-8000-000000000007",
    section: "speaking",
    type: "part3",
    difficulty: 4,
    prompt: {
      skill: "speaking",
      part: 3,
      title: "Places and productivity",
      speakSeconds: 240,
      questions: [
        "Why do you think some environments help people concentrate better than others?",
        "Should employers let people choose where they work? Why or why not?",
        "How might the places where people study change in the future?",
      ],
    },
    answerKey: null,
  },
];

/* ------------------------------------------------------------------ */
/* Rubrics — original one-line summaries per band, per criterion.      */
/* Editable data, never baked into prompts (schema comment rule).      */
/* ------------------------------------------------------------------ */

export interface SeedRubric {
  section: string;
  criterionName: string;
  bandDescriptors: Record<string, string>;
}

const writingCriteria = (taskCriterion: string): SeedRubric[] => [
  {
    section: "",
    criterionName: taskCriterion,
    bandDescriptors: {
      "9": "Fully addresses every part of the task with a well-developed, relevant position throughout.",
      "8": "Covers all parts of the task well; ideas are relevant and extended with minor lapses.",
      "7": "Addresses all parts, though some ideas are underdeveloped or generalised.",
      "6": "Addresses the task but with uneven coverage; some ideas unclear or insufficiently supported.",
      "5": "Addresses the task only partially; position unclear or ideas repetitive.",
      "4": "Responds minimally or tangentially to the task; ideas hard to identify.",
    },
  },
  {
    section: "",
    criterionName: "Coherence and Cohesion",
    bandDescriptors: {
      "9": "Effortless flow; paragraphing and linking are invisible because they always serve the message.",
      "8": "Logically sequenced with well-managed paragraphs; occasional mechanical linking.",
      "7": "Clear overall progression; some over- or under-use of linking devices.",
      "6": "Generally coherent but linking is formulaic or referencing occasionally unclear.",
      "5": "Some organisation but progression is hard to follow; paragraphing may be inadequate.",
      "4": "Ideas are disconnected or ordering obscures the message.",
    },
  },
  {
    section: "",
    criterionName: "Lexical Resource",
    bandDescriptors: {
      "9": "Wide, natural, precise vocabulary; rare slips only.",
      "8": "Fluent and flexible wording; uncommon items used well with occasional inaccuracy.",
      "7": "Some flexibility and less common vocabulary; noticeable but non-impeding errors.",
      "6": "Adequate range for the task; errors in word choice or form sometimes distract.",
      "5": "Limited range; repetition and errors that occasionally impede meaning.",
      "4": "Basic vocabulary used repetitively; errors often strain understanding.",
    },
  },
  {
    section: "",
    criterionName: "Grammatical Range and Accuracy",
    bandDescriptors: {
      "9": "Full range of structures used accurately and appropriately; slips are rare.",
      "8": "Wide range with mostly error-free sentences; occasional non-systematic errors.",
      "7": "Mix of simple and complex forms; good control with some errors remaining.",
      "6": "Some complex structures attempted; errors seldom block meaning but are frequent.",
      "5": "Limited range; frequent errors that sometimes cause difficulty for the reader.",
      "4": "Mainly simple structures with frequent, intrusive errors.",
    },
  },
];

export const SEED_RUBRICS: SeedRubric[] = [
  ...writingCriteria("Task Achievement").map((r) => ({
    ...r,
    section: "writing_task_1",
  })),
  ...writingCriteria("Task Response").map((r) => ({
    ...r,
    section: "writing_task_2",
  })),
  {
    section: "speaking",
    criterionName: "Fluency and Coherence",
    bandDescriptors: {
      "9": "Speaks at length effortlessly; any hesitation is to find ideas, not words.",
      "8": "Fluent with only occasional repetition or self-correction; topics developed coherently.",
      "7": "Keeps going without noticeable effort, though some hesitation or repetition.",
      "6": "Willing to speak at length but loses coherence at times through hesitation or repetition.",
      "5": "Maintains flow only with noticeable effort, slow speech, or reliance on repetition.",
      "4": "Frequent pauses and breakdowns disrupt the message.",
    },
  },
  {
    section: "speaking",
    criterionName: "Lexical Resource",
    bandDescriptors: {
      "9": "Precise, idiomatic vocabulary on any topic; paraphrases effortlessly.",
      "8": "Wide resource used flexibly; occasional inaccuracies with less common items.",
      "7": "Discusses varied topics; some less common vocabulary and effective paraphrase.",
      "6": "Enough vocabulary for extended discussion though sometimes imprecise.",
      "5": "Talks about familiar topics; limited flexibility and frequent paraphrase attempts.",
      "4": "Simple vocabulary; struggles to paraphrase; frequent searching for words.",
    },
  },
  {
    section: "speaking",
    criterionName: "Grammatical Range and Accuracy",
    bandDescriptors: {
      "9": "Full range of structures used naturally; errors are rare slips.",
      "8": "Wide range; most sentences error-free with only occasional lapses.",
      "7": "Complex structures attempted with reasonable control; some persistent errors.",
      "6": "Mix of simple and complex forms; errors recur but rarely block meaning.",
      "5": "Basic sentence forms with reasonable accuracy; complex attempts usually contain errors.",
      "4": "Short, memorised or formulaic utterances; frequent errors.",
    },
  },
  {
    section: "speaking",
    criterionName: "Pronunciation",
    bandDescriptors: {
      "9": "Effortlessly intelligible; full range of features used with precision.",
      "8": "Easy to understand throughout; accent has minimal effect on intelligibility.",
      "7": "Generally intelligible; some features of connected speech used well.",
      "6": "Usually intelligible though mispronunciations occasionally demand listener effort.",
      "5": "Intelligible despite frequent lapses; listener effort needed at times.",
      "4": "Mispronunciations frequently obscure meaning.",
    },
  },
];
