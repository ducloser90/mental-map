import { MindMapDocument } from '../types/mindmap';

export function createDefaultSampleMaps(): MindMapDocument[] {
  const now = Date.now();

  const architectureMap: MindMapDocument = {
    id: 'map_sample_systems',
    title: 'Knowledge Synthesis & Systems Thinking',
    createdAt: now - 3600_000 * 5,
    updatedAt: now - 600_000,
    layout: 'right',
    root: {
      id: 'root_sys',
      title: 'Knowledge Synthesis & Systems Thinking',
      description: 'Core mental models for organizing complex research',
      notes:
        'A structured framework for turning raw reading notes into durable, interconnected insights. Click any branch toggle to expand or collapse sub-topics independently.',
      color: 'indigo',
      collapsed: false,
      children: [
        {
          id: 'b1_capture',
          title: 'Information Capture',
          description: 'Filtering signal from noise',
          notes:
            'Focus on capturing claims, evidence, and open questions in your own words rather than copying verbatim highlights.',
          color: 'indigo',
          collapsed: false,
          children: [
            {
              id: 'b1_1_sources',
              title: 'Primary Sources',
              description: 'Papers, books & empirical datasets',
              notes:
                'Always trace secondary summaries back to primary research papers or raw datasets to preserve nuance.',
              children: [
                {
                  id: 'b1_1_1_audit',
                  title: 'Source Reliability Audit',
                  description: 'Methodology & sample size check',
                  notes: 'Check replication status, sample size, and funding disclosures before treating a finding as settled.',
                  children: [],
                },
                {
                  id: 'b1_1_2_citations',
                  title: 'Citation Chaining',
                  description: 'Forward and backward references',
                  notes: 'Trace seminal papers forward using citation indexes and backward through key bibliography entries.',
                  children: [],
                },
              ],
            },
            {
              id: 'b1_2_atomic',
              title: 'Atomic Note-Taking',
              description: 'One concept per standalone node',
              notes:
                'Atomic notes remain understandable out of context and can be recombined across multiple projects.',
              children: [],
            },
          ],
        },
        {
          id: 'b2_dynamics',
          title: 'System Dynamics',
          description: 'Feedback loops, delays & leverage',
          notes:
            'Complex systems resist linear cause-and-effect reasoning because feedback loops amplify or dampen change over time.',
          color: 'emerald',
          collapsed: false,
          children: [
            {
              id: 'b2_1_reinforcing',
              title: 'Reinforcing Loops',
              description: 'Compounding growth or decay',
              notes:
                'Network effects, compound interest, and skill acquisition are classic reinforcing loops.',
              children: [],
            },
            {
              id: 'b2_2_balancing',
              title: 'Balancing Loops',
              description: 'Goal-seeking & homeostasis',
              notes:
                'Thermostats, market supply-demand equilibrium, and immune responses stabilize systems around a target state.',
              children: [],
            },
            {
              id: 'b2_3_leverage',
              title: 'Leverage Points',
              description: 'Where small shifts transform outcomes',
              notes:
                'Donella Meadows ranked information flows, system rules, and shared goals among the highest-leverage interventions.',
              collapsed: true,
              children: [
                {
                  id: 'b2_3_1_buffers',
                  title: 'Buffers & Stabilizing Stocks',
                  description: 'Absorbing sudden shocks',
                  notes: 'Maintaining reserve capacity reduces fragility during demand spikes.',
                  children: [],
                },
                {
                  id: 'b2_3_2_delays',
                  title: 'Information Delays',
                  description: 'Shortening feedback latency',
                  notes: 'Faster feedback prevents over-correction oscillations.',
                  children: [],
                },
                {
                  id: 'b2_3_3_paradigms',
                  title: 'Mental Paradigms',
                  description: 'Shared assumptions shaping goals',
                  notes: 'Changing the underlying goal of a system alters every downstream rule.',
                  children: [],
                },
              ],
            },
          ],
        },
        {
          id: 'b3_synthesis',
          title: 'Synthesis & Output',
          description: 'Turning structure into clear artifacts',
          notes:
            'Understanding deepens when ideas are forced into concrete visual maps, essays, or prototypes.',
          color: 'sky',
          collapsed: false,
          children: [
            {
              id: 'b3_1_hierarchies',
              title: 'Visual Hierarchies',
              description: 'Spatial grouping & progressive disclosure',
              notes:
                'Collapsible trees keep high-level architecture visible while tucking away implementation details until needed.',
              children: [],
            },
            {
              id: 'b3_2_critique',
              title: 'Adversarial Review',
              description: 'Steelmanning counter-arguments',
              notes:
                'Explicitly map weak assumptions and edge cases beside every major claim.',
              children: [],
            },
          ],
        },
        {
          id: 'b4_decision',
          title: 'Decision Hygiene',
          description: 'Reducing bias under uncertainty',
          notes:
            'Structured checklists and pre-mortems improve judgment without slowing down routine execution.',
          color: 'amber',
          collapsed: false,
          children: [
            {
              id: 'b4_1_premortem',
              title: 'Pre-Mortem Analysis',
              description: 'Imagine failure before launch',
              notes:
                'Ask the team to assume the project failed six months from now and write down the most likely causes.',
              children: [],
            },
            {
              id: 'b4_2_reversible',
              title: 'Two-Way Door Decisions',
              description: 'Decide fast when rollback is cheap',
              notes:
                'Reserve deep consensus analysis for irreversible one-way doors.',
              children: [],
            },
          ],
        },
      ],
    },
  };

  const launchMap: MindMapDocument = {
    id: 'map_sample_launch',
    title: 'Product Launch Blueprint',
    createdAt: now - 86400_000,
    updatedAt: now - 3600_000 * 2,
    layout: 'bilateral',
    root: {
      id: 'root_launch',
      title: 'Product Launch Blueprint',
      description: 'Cross-functional release plan',
      notes: 'Coordinated checklist across engineering, positioning, and customer onboarding.',
      color: 'violet',
      collapsed: false,
      children: [
        {
          id: 'l_eng',
          title: 'Engineering Readiness',
          description: 'Reliability & performance gates',
          color: 'indigo',
          collapsed: false,
          children: [
            {
              id: 'l_eng_1',
              title: 'Load & Stress Testing',
              description: 'Verify 3x expected peak traffic',
              children: [],
            },
            {
              id: 'l_eng_2',
              title: 'Rollback Runbook',
              description: 'Feature flags & DB migration safety',
              children: [],
            },
          ],
        },
        {
          id: 'l_pos',
          title: 'Positioning & Messaging',
          description: 'Clear value narrative',
          color: 'emerald',
          collapsed: false,
          children: [
            {
              id: 'l_pos_1',
              title: 'Interactive Demo Flow',
              description: 'Zero-signup sandbox experience',
              children: [],
            },
            {
              id: 'l_pos_2',
              title: 'Customer Case Proofs',
              description: 'Concrete before/after benchmarks',
              children: [],
            },
          ],
        },
        {
          id: 'l_enable',
          title: 'Onboarding & Support',
          description: 'First-5-minute activation',
          color: 'amber',
          collapsed: false,
          children: [
            {
              id: 'l_enable_1',
              title: 'Starter Templates',
              description: 'Pre-filled examples per persona',
              children: [],
            },
            {
              id: 'l_enable_2',
              title: 'Help Center Guides',
              description: 'Keyboard shortcuts & export walkthroughs',
              children: [],
            },
          ],
        },
        {
          id: 'l_metrics',
          title: 'Post-Launch Telemetry',
          description: 'Day 1 to Day 30 retention',
          color: 'rose',
          collapsed: false,
          children: [
            {
              id: 'l_metrics_1',
              title: 'Activation Funnel',
              description: 'Track time-to-first-value',
              children: [],
            },
            {
              id: 'l_metrics_2',
              title: 'Qualitative Feedback Loop',
              description: 'User interviews in week one',
              children: [],
            },
          ],
        },
      ],
    },
  };

  return [architectureMap, launchMap];
}
