import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toast } from '@/hooks/use-toast';
import Footer from "@/components/Footer";

/* ---------- API base (talk directly to backend:5000) ---------- */
const API_BASE = 'http://localhost:5000';

/* ---------- Strong types ---------- */
type PhaseId = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

interface Phase {
  id: PhaseId;
  name: string;
  emoji: string;
  color: string;
}

type DietChoice = 'Veg' | 'Non-Veg' | 'Combined';
type MealsPerDay = '3' | '4' | '5';
type CaloriePreset = '1500' | '1800' | '2000' | 'custom';

type FoodType = 'Veg' | 'Non-Veg';
type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type Goal =
  | 'Weight Loss'
  | 'Hormonal Balance'
  | 'Energy Boost'
  | 'Reduce Bloating'
  | 'Immune Support'
  | 'Blood Sugar Control';

interface Recipe {
  title: string;
  description: string; // primary ingredients
  calories: string;    // display
  time: string;        // display
  type: FoodType;
  benefits: string[];
  image: string;       // emoji
  instructions: string;
}

/* ---------- Minimal payload from modal ---------- */
interface PreferencesPayload {
  dietChoice: DietChoice;
  mealsPerDay: number;
  calorieTarget?: number;
  allergies: string[];
  avoidList: string[];
  lowGI: boolean;
  antiInflammatory: boolean;
  fileName: string;
}

/* ---------- Constants ---------- */
const mealTypeOptions: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const goalOptions: Goal[] = [
  'Weight Loss',
  'Hormonal Balance',
  'Energy Boost',
  'Reduce Bloating',
  'Immune Support',
  'Blood Sugar Control',
];

const phases: readonly Phase[] = [
  { id: 'menstrual',  name: 'Menstrual Phase',  emoji: '🩸', color: 'from-red-400 to-pink-400' },
  { id: 'follicular', name: 'Follicular Phase', emoji: '🌱', color: 'from-green-400 to-blue-400' },
  { id: 'ovulation',  name: 'Ovulation Phase',  emoji: '🌸', color: 'from-purple-400 to-pink-400' },
  { id: 'luteal',     name: 'Luteal Phase',     emoji: '🍂', color: 'from-orange-400 to-red-400' },
];

/* ---------- Page ---------- */
const DietRecommendations = () => {
  const [activePhase, setActivePhase] = useState<PhaseId>('menstrual');
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [isRecipeOpen, setIsRecipeOpen] = useState(false);

  // Recipes for each phase
  const recommendations: Record<PhaseId, Recipe[]> = {
    menstrual: [
      {
        title: 'Warm Ginger-Turmeric Tea',
        description: 'Fresh ginger, turmeric powder, honey, lemon, water',
        calories: '50 kcal',
        time: '10 mins',
        type: 'Veg',
        benefits: ['Anti-inflammatory', 'Soothes cramps', 'Reduces bloating'],
        image: '🫖',
        instructions:
          'Boil water in a small saucepan. Add sliced fresh ginger and a pinch of turmeric powder. Let it simmer gently for a few minutes until aromatic. Turn off the heat and strain into a mug. Add honey and a squeeze of lemon to taste, then serve warm.',
      },
      {
        title: 'Beetroot & Spinach Soup',
        description: 'Beetroot, spinach, garlic, onion, vegetable broth, olive oil',
        calories: '120 kcal',
        time: '20 mins',
        type: 'Veg',
        benefits: ['Iron-rich', 'Reduces fatigue'],
        image: '🍲',
        instructions:
          'Heat olive oil in a pot and sauté chopped onions and garlic until soft. Add diced beetroot and cook for a few minutes. Pour in vegetable broth and simmer until the beetroot is tender. Add spinach leaves and cook briefly until wilted. Blend the soup until smooth, season with salt and pepper, and serve warm.',
      },
      {
        title: 'Lentil & Vegetable Stew',
        description: 'Red lentils, carrots, celery, tomatoes, spices',
        calories: '250 kcal',
        time: '30 mins',
        type: 'Veg',
        benefits: ['Rich in fiber and protein', 'Alleviates cramps'],
        image: '🥘',
        instructions:
          'Rinse red lentils thoroughly. In a pot, sauté chopped onions, carrots, and celery in a little oil until softened. Add lentils, chopped tomatoes, and your preferred spices. Cover with water or broth and simmer until the lentils are tender and the stew thickens. Adjust seasoning and serve hot.',
      },
      {
        title: 'Salmon & Quinoa Salad',
        description: 'Salmon, quinoa, leafy greens, olive oil dressing',
        calories: '320 kcal',
        time: '25 mins',
        type: 'Non-Veg',
        benefits: ['Omega-3 rich', 'Reduces inflammation'],
        image: '🐟',
        instructions:
          'Cook quinoa according to package instructions and let it cool slightly. Season and pan-sear or bake the salmon until cooked through. In a bowl, combine leafy greens, cooked quinoa, and flaked salmon. Drizzle with olive oil, lemon juice, salt, and pepper, then toss gently and serve.',
      },
      {
        title: 'Banana & Almond Smoothie',
        description: 'Bananas, almond milk, almonds, cinnamon',
        calories: '180 kcal',
        time: '5 mins',
        type: 'Veg',
        benefits: ['Magnesium-rich', 'Mood enhancement'],
        image: '🥤',
        instructions:
          'Add peeled bananas, almond milk, a handful of almonds, and a pinch of cinnamon to a blender. Blend until completely smooth and creamy. Adjust thickness with more milk if needed, pour into a glass, and enjoy immediately.',
      },
      {
        title: 'Egg & Veggie Omelette',
        description: 'Eggs, spinach, bell peppers, tomatoes',
        calories: '200 kcal',
        time: '15 mins',
        type: 'Non-Veg',
        benefits: ['Protein-rich', 'Energy boost'],
        image: '🍳',
        instructions:
          'Beat eggs in a bowl with a pinch of salt and pepper. In a pan, sauté chopped spinach, bell peppers, and tomatoes until softened. Pour the beaten eggs over the veggies and cook on low heat until set. Fold the omelette gently and serve warm.',
      },
    ],
    follicular: [
      {
        title: 'Chickpea & Vegetable Stir-Fry',
        description: 'Chickpeas, broccoli, carrots, bell peppers, sesame oil',
        calories: '220 kcal',
        time: '20 mins',
        type: 'Veg',
        benefits: ['Energy boost', 'Hormone balancing'],
        image: '🥗',
        instructions:
          'Heat sesame oil in a wok or pan. Add chopped carrots and bell peppers and stir-fry for a few minutes. Add broccoli florets and cooked chickpeas. Season with soy sauce, ginger, and garlic if desired. Stir-fry until vegetables are tender-crisp and serve hot.',
      },
      {
        title: 'Greek Yogurt & Berry Parfait',
        description: 'Greek yogurt, mixed berries, oats, honey',
        calories: '180 kcal',
        time: '10 mins',
        type: 'Veg',
        benefits: ['Probiotics for digestion', 'Antioxidants'],
        image: '🥣',
        instructions:
          'In a glass or bowl, layer Greek yogurt, a spoonful of oats, and mixed berries. Repeat the layers as desired. Drizzle with honey on top. Serve immediately as a fresh, layered parfait.',
      },
      {
        title: 'Tofu & Veggie Skewers',
        description: 'Firm tofu, zucchini, bell peppers, mushrooms',
        calories: '200 kcal',
        time: '25 mins',
        type: 'Veg',
        benefits: ['Protein-rich', 'Low GI'],
        image: '🍢',
        instructions:
          'Cut firm tofu and vegetables into bite-sized pieces. Thread them onto skewers. Brush with a simple marinade of olive oil, herbs, and spices. Grill or bake until the tofu is lightly browned and the vegetables are tender. Serve warm.',
      },
      {
        title: 'Chicken & Veggie Quinoa Bowl',
        description: 'Chicken breast, quinoa, mixed vegetables',
        calories: '340 kcal',
        time: '30 mins',
        type: 'Non-Veg',
        benefits: ['High protein', 'Promotes muscle repair'],
        image: '🍽️',
        instructions:
          'Cook quinoa according to package instructions. Season and cook chicken breast in a pan or oven until done, then slice. Sauté or steam mixed vegetables. Assemble the bowl with quinoa at the base, topped with sliced chicken and veggies. Add a light dressing or squeeze of lemon before serving.',
      },
      {
        title: 'Spinach & Paneer Salad',
        description: 'Paneer, spinach, cherry tomatoes, lemon dressing',
        calories: '230 kcal',
        time: '15 mins',
        type: 'Veg',
        benefits: ['Calcium and iron-rich', 'Boosts energy'],
        image: '🥬',
        instructions:
          'Cube paneer and lightly sauté or grill if you prefer it warm. In a bowl, add fresh spinach leaves and halved cherry tomatoes. Add the paneer cubes on top. Drizzle with a simple dressing made from lemon juice, olive oil, salt, and pepper, then toss gently.',
      },
      {
        title: 'Vegetable Besan Chilla',
        description: 'Chickpea flour, onions, tomatoes, spices',
        calories: '200 kcal',
        time: '15 mins',
        type: 'Veg',
        benefits: ['Protein-rich', 'Supports metabolism'],
        image: '🥞',
        instructions:
          'In a bowl, mix chickpea flour with water to form a smooth batter. Add finely chopped onions, tomatoes, green chilies, and spices. Heat a non-stick pan and pour a ladleful of batter, spreading it into a thin circle. Cook on both sides until golden and serve hot.',
      },
    ],
    ovulation: [
      {
        title: 'Avocado & Egg Toast',
        description: 'Avocado, eggs, whole-grain bread',
        calories: '280 kcal',
        time: '15 mins',
        type: 'Non-Veg',
        benefits: ['Healthy fats', 'Protein boost'],
        image: '🥑',
        instructions:
          'Toast slices of whole-grain bread. Mash ripe avocado with a little salt and lemon juice. Spread the avocado mixture on the toast. Top with a fried, poached, or boiled egg. Sprinkle with pepper or chili flakes and serve immediately.',
      },
      {
        title: 'Mixed Berry Smoothie Bowl',
        description: 'Mixed berries, banana, coconut milk, chia seeds',
        calories: '220 kcal',
        time: '10 mins',
        type: 'Veg',
        benefits: ['Rich in antioxidants', 'Enhances energy'],
        image: '🍓',
        instructions:
          'Blend mixed berries, banana, and coconut milk until thick and smooth. Pour into a bowl. Top with chia seeds and any extra fruit or nuts you like. Eat with a spoon as a thick smoothie bowl.',
      },
      {
        title: 'Quinoa & Veggie Buddha Bowl',
        description: 'Quinoa, sweet potatoes, kale, avocado',
        calories: '300 kcal',
        time: '25 mins',
        type: 'Veg',
        benefits: ['Nutrient-dense', 'Hormonal support'],
        image: '🥗',
        instructions:
          'Cook quinoa and set aside. Roast cubed sweet potatoes with a little oil and salt until tender. In a bowl, arrange quinoa, roasted sweet potato, chopped kale, and sliced avocado. Drizzle with a simple dressing of olive oil and lemon juice and serve.',
      },
      {
        title: 'Grilled Chicken & Salad Wrap',
        description: 'Grilled chicken, salad veggies, whole-grain wrap',
        calories: '350 kcal',
        time: '20 mins',
        type: 'Non-Veg',
        benefits: ['Lean protein', 'Energy boosting'],
        image: '🌯',
        instructions:
          'Grill or pan-cook seasoned chicken breast and slice it into strips. Lay out a whole-grain wrap and add salad veggies like lettuce, tomatoes, and cucumbers. Place the chicken strips on top, add a light sauce or yogurt dressing, then roll the wrap tightly and serve.',
      },
      {
        title: 'Sprouts & Veggie Salad',
        description: 'Mixed sprouts, cucumber, tomatoes, lemon',
        calories: '180 kcal',
        time: '15 mins',
        type: 'Veg',
        benefits: ['Protein-rich', 'Digestive aid'],
        image: '🌱',
        instructions:
          'Rinse mixed sprouts thoroughly. In a bowl, combine sprouts with chopped cucumber and tomatoes. Squeeze fresh lemon juice over the salad, season with salt and pepper, and mix gently. Serve fresh.',
      },
      {
        title: 'Lentil & Vegetable Soup',
        description: 'Lentils, vegetables, broth',
        calories: '220 kcal',
        time: '30 mins',
        type: 'Veg',
        benefits: ['High protein and fiber', 'Digestive health'],
        image: '🍲',
        instructions:
          'Rinse lentils well. In a pot, sauté chopped onions and garlic in a little oil. Add lentils, chopped vegetables, and broth or water. Simmer until the lentils and vegetables are tender. Season to taste and serve the soup warm.',
      },
    ],
    luteal: [
      {
        title: 'Sweet Potato & Lentil Curry',
        description: 'Sweet potato, lentils, coconut milk, spices',
        calories: '290 kcal',
        time: '30 mins',
        type: 'Veg',
        benefits: ['Reduces PMS symptoms', 'Rich in vitamins'],
        image: '🍛',
        instructions:
          'In a pot, sauté onions and spices in a little oil. Add diced sweet potato and rinsed lentils. Pour in water or broth and simmer until both are almost tender. Stir in coconut milk and cook until the curry thickens slightly. Adjust seasoning and serve with rice or roti.',
      },
      {
        title: 'Chicken & Vegetable Soup',
        description: 'Chicken, carrots, celery, onions',
        calories: '260 kcal',
        time: '30 mins',
        type: 'Non-Veg',
        benefits: ['Immune support', 'Comforting'],
        image: '🍲',
        instructions:
          'In a pot, add chicken pieces, chopped carrots, celery, and onions. Cover with water or broth and bring to a boil. Simmer until the chicken is cooked and the vegetables are tender. Remove any bones if needed, season with salt and pepper, and serve hot.',
      },
      {
        title: 'Brown Rice & Vegetable Stir-fry',
        description: 'Brown rice, mixed vegetables, soy sauce',
        calories: '250 kcal',
        time: '20 mins',
        type: 'Veg',
        benefits: ['Fiber-rich', 'Reduces bloating'],
        image: '🍚',
        instructions:
          'Cook brown rice and let it cool slightly. In a pan or wok, stir-fry mixed vegetables in a little oil. Add the cooked rice and splash in soy sauce or tamari. Stir-fry until everything is heated through and well combined, then serve.',
      },
      {
        title: 'Banana & Walnut Overnight Oats',
        description: 'Oats, bananas, walnuts, almond milk',
        calories: '230 kcal',
        time: '10 mins',
        type: 'Veg',
        benefits: ['Magnesium-rich', 'Improves sleep quality'],
        image: '🥣',
        instructions:
          'In a jar or bowl, combine oats and almond milk. Add sliced bananas and chopped walnuts. Mix well, cover, and refrigerate overnight. In the morning, give it a stir and add a little more milk or toppings if needed before eating.',
      },
      {
        title: 'Egg & Veggie Scramble',
        description: 'Eggs, spinach, bell peppers',
        calories: '220 kcal',
        time: '15 mins',
        type: 'Non-Veg',
        benefits: ['High protein', 'Stabilizes mood'],
        image: '🍳',
        instructions:
          'Beat eggs in a bowl with salt and pepper. In a pan, sauté chopped bell peppers and spinach until softened. Pour in the eggs and gently scramble everything together until cooked through. Serve warm.',
      },
      {
        title: 'Spinach & Mushroom Pasta',
        description: 'Whole-grain pasta, spinach, mushrooms, garlic',
        calories: '320 kcal',
        time: '25 mins',
        type: 'Veg',
        benefits: ['Iron-rich', 'Comfort meal'],
        image: '🍝',
        instructions:
          'Cook whole-grain pasta according to package instructions. In a pan, sauté sliced mushrooms and garlic in a little olive oil. Add spinach and cook until wilted. Toss the cooked pasta with the vegetables, season with salt and pepper, and add a splash of pasta water or a little olive oil if needed.',
      },
    ],
  };

  const nutritionTips = [
    { title: 'Balance Blood Sugar', description: 'Combine protein, healthy fats, and complex carbs at each meal', icon: '⚖️' },
    { title: 'Anti-Inflammatory Foods', description: 'Include turmeric, ginger, berries, and leafy greens daily', icon: '🌿' },
    { title: 'Limit Processed Foods', description: 'Reduce sugar, refined carbs, and processed foods to manage insulin', icon: '🚫' },
    { title: 'Stay Hydrated', description: 'Drink 8-10 glasses of water daily to support hormone balance', icon: '💧' },
  ];

  /* ---------- Actions ---------- */

  const handleSubmitPreferences = async (payload: PreferencesPayload) => {
    setIsPlannerOpen(false);
    setIsGenerating(true);
    setPdfUrl(null);

    toast({
      title: "Generating your weekly meal plan…",
      description: "We’re tailoring recipes to your preferences.",
    });

    try {
      const body = {
        userId: "demoUser",
        dietChoice: payload.dietChoice,
        mealsPerDay: payload.mealsPerDay,
        calorieTarget: payload.calorieTarget ?? 1800,
        allergies: Array.isArray(payload.allergies) ? payload.allergies : [],
        avoidList: Array.isArray(payload.avoidList) ? payload.avoidList : [],
        phase: activePhase,
        goal: undefined,
        fileName: payload.fileName || undefined,
      };

      const res = await fetch(`${API_BASE}/api/ai/diet/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit", // no cookies needed
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let message = "Failed to generate meal plan";
        try {
          const err = await res.json();
          if (err && typeof err.detail === "string") {
            message = err.detail;
          } else if (err && Array.isArray(err.detail)) {
            const first = err.detail[0];
            if (first && typeof first.msg === "string") message = first.msg;
          }
        } catch {
          // response wasn't JSON, just keep default message
        }
        throw new Error(message);
      }

      const data: { savedTxtPath: string } = await res.json();
      const fileName = data.savedTxtPath.split(/[\\/]/).pop() || data.savedTxtPath;
      const downloadUrl = `${API_BASE}/api/ai/diet/file?name=${encodeURIComponent(fileName)}`;

      setPdfUrl(downloadUrl);
      setIsGenerating(false);

      toast({
        title: "Meal plan ready!",
        description: "You can now download your personalized weekly plan.",
      });
    } catch (err) {
      setIsGenerating(false);
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Please try again in a bit.";

      console.error("Diet plan error:", err);
      toast({
        title: "Could not generate plan",
        description: message,
        variant: "destructive",
      });
    }
  };

  /* ---------- UI ---------- */
  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="text-4xl font-bold mb-4">
            <span className="text-4xl mr-2">🍎</span>
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Personalized Diet Recommendations
            </span>
          </h1>

          <p className="text-lg text-gray-300">
            AI-powered nutrition guidance tailored to your menstrual cycle and PCOS needs
          </p>
        </div>

        {/* Phase Selector */}
        <div className="flex flex-wrap justify-center gap-4 mb-8 animate-fade-in-up stagger-1">
          {phases.map((phase) => (
            <button
              key={phase.id}
              onClick={() => setActivePhase(phase.id)}
              className={`px-6 py-3 rounded-2xl font-medium transition-all duration-300 ${
                activePhase === phase.id
                  ? `bg-gradient-to-r ${phase.color} text-white shadow-lg scale-105`
                  : 'bg-gray-800/60 text-gray-300 hover:bg-pink-900/20 border border-pink-800/30'
              }`}
            >
              {phase.emoji} {phase.name}
            </button>
          ))}
        </div>

        {/* Recommendations Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {recommendations[activePhase].map((recipe, index) => (
            <div
              key={index}
              className={`pcos-card p-6 group hover:scale-105 transition-all duration-500 animate-fade-in-up stagger-${index + 2} relative`}
            >
              {/* Diet type indicator */}
              <div className="absolute top-4 right-4 text-2xl">
                {recipe.type === 'Veg' ? '🟢' : '🔴'}
              </div>

              <div className="text-6xl mb-4 text-center">{recipe.image}</div>

              <h3 className="text-lg font-semibold text-white mb-2">{recipe.title}</h3>
              <div className="flex items-center mb-2">
                <span
                  className={`px-2 py-1 text-xs rounded-full mr-2 ${
                    recipe.type === 'Veg'
                      ? 'bg-green-900/30 text-green-300 border border-green-700/30'
                      : 'bg-red-900/30 text-red-300 border border-red-700/30'
                  }`}
                >
                  {recipe.type}
                </span>
              </div>

              <div className="flex items-center space-x-4 mb-4 text-sm text-gray-400">
                <div className="flex items-center space-x-1">
                  <span>🔥</span>
                  <span>{recipe.calories}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <Clock className="w-4 h-4" />
                  <span>{recipe.time}</span>
                </div>
              </div>

              <p className="text-gray-300 mb-4 text-sm leading-relaxed">
                {recipe.description}
              </p>

              <div className="mb-4">
                <div className="flex flex-wrap gap-2">
                  {recipe.benefits.map((benefit, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-pink-900/30 text-pink-300 text-xs rounded-full border border-pink-700/30"
                    >
                      {benefit}
                    </span>
                  ))}
                </div>
              </div>

              <Button
                className="w-full bg-gradient-to-r from-pink-400 to-purple-400 hover:from-pink-500 hover:to-purple-500"
                onClick={() => {
                  setSelectedRecipe(recipe);
                  setIsRecipeOpen(true);
                }}
              >
                View Recipe →
              </Button>
            </div>
          ))}
        </div>

        {/* Meal Planning */}
        <div className="mb-8 pcos-card p-8 animate-fade-in-up stagger-6">
          <h2 className="text-2xl font-semibold mb-6 text-white text-center">
            <span className="text-2xl">📅</span> Weekly Meal Plan
          </h2>
          <div className="text-center">
            <p className="text-gray-300 mb-6">
              Get a personalized weekly meal plan based on your current cycle phase and preferences
            </p>
            <div className="flex items-center gap-3 justify-center">
              <Button className="pcos-button text-lg" onClick={() => setIsPlannerOpen(true)}>
                Generate Meal Plan ✨
              </Button>
              <Button
                variant="secondary"
                className="text-sm"
                disabled={!pdfUrl}
                onClick={() => pdfUrl && (window.location.href = pdfUrl)}
                title={pdfUrl ? 'Download your meal plan PDF' : 'PDF will be available after generation'}
              >
                Download Meal Plan
              </Button>
            </div>
            {isGenerating && (
              <p className="mt-3 text-sm text-gray-400">
                Generating your plan… this usually takes a moment.
              </p>
            )}
          </div>
        </div>

        {/* Nutrition Tips */}
        <div className="pcos-card p-8 animate-fade-in-up stagger-5">
          <h2 className="text-2xl font-semibold mb-6 text-white text-center">
            <span className="text-2xl">🌟</span> PCOS Nutrition Tips
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {nutritionTips.map((tip, index) => (
              <div
                key={index}
                className="text-center p-4 bg-gray-800/40 border border-pink-800/30 rounded-xl"
              >
                <div className="text-3xl mb-3">{tip.icon}</div>
                <h3 className="font-semibold text-white mb-2">{tip.title}</h3>
                <p className="text-sm text-gray-300">{tip.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <Footer />

      {/* Recipe details dialog */}
      {selectedRecipe && (
        <RecipeDialog
          open={isRecipeOpen}
          onOpenChange={(open) => {
            setIsRecipeOpen(open);
            if (!open) setSelectedRecipe(null);
          }}
          recipe={selectedRecipe}
        />
      )}

      {/* Preferences modal */}
      <PreferencesModalSimple
        open={isPlannerOpen}
        onOpenChange={setIsPlannerOpen}
        phaseName={phases.find((p) => p.id === activePhase)?.name}
        onSubmit={handleSubmitPreferences}
      />
    </div>
  );
};

export default DietRecommendations;

/* ===========================================================
   Meal plan preferences dialog
   =========================================================== */
function PreferencesModalSimple({
  open,
  onOpenChange,
  onSubmit,
  phaseName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (payload: PreferencesPayload) => void;
  phaseName?: string;
}) {
  const [fileName, setFileName] = useState('');
  const [dietChoice, setDietChoice] = useState<DietChoice>('Veg');
  const [mealsPerDay, setMealsPerDay] = useState<MealsPerDay>('3');
  const [caloriePreset, setCaloriePreset] = useState<CaloriePreset>('1800');
  const [customCalories, setCustomCalories] = useState<string>('');
  const [allergies, setAllergies] = useState('');
  const [avoidList, setAvoidList] = useState('');
  const [lowGI, setLowGI] = useState(false);
  const [antiInflammatory, setAntiInflammatory] = useState(false);

  const calorieTarget = useMemo(() => {
    if (caloriePreset !== 'custom') return Number(caloriePreset);
    const n = parseInt(customCalories || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [caloriePreset, customCalories]);

  const handleSubmit = () => {
    if (caloriePreset === 'custom' && !calorieTarget) return;
    onSubmit({
      dietChoice,
      mealsPerDay: Number(mealsPerDay),
      calorieTarget,
      allergies: allergies.split(',').map((s) => s.trim()).filter(Boolean),
      avoidList: avoidList.split(',').map((s) => s.trim()).filter(Boolean),
      lowGI,
      antiInflammatory,
      fileName,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="
          sm:max-w-md w-[92vw] md:w-[560px]
          p-0 bg-gray-900 border border-pink-800/30 rounded-2xl
          overflow-hidden max-h-[85vh]
          flex flex-col
        "
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <DialogHeader className="px-6 py-4 border-b border-pink-800/20 bg-gray-900/95 backdrop-blur">
          <DialogTitle className="text-white">Meal Plan Preferences</DialogTitle>
          <DialogDescription className="text-gray-400">
            Tell us your basics. We’ll tailor a weekly plan
            {phaseName ? (
              <>
                {' '}
                for the{' '}
                <span className="font-medium text-pink-300">
                  {phaseName}
                </span>
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4 pb-6 md:pb-10 space-y-4 overflow-y-auto min-h-0">
          {/* Diet */}
          <div className="space-y-2">
            <Label className="text-gray-200">Dietary Preference</Label>
            <RadioGroup
              value={dietChoice}
              onValueChange={(v) => setDietChoice(v as DietChoice)}
              className="grid grid-cols-3 gap-3"
            >
              {(['Veg', 'Non-Veg', 'Combined'] as const).map((opt) => (
                <label
                  key={opt}
                  className="flex items-center gap-2 rounded-lg border border-pink-800/30 bg-gray-800/40 p-3"
                >
                  <RadioGroupItem value={opt} id={`diet-${opt}`} />
                  <span className="text-gray-200">{opt}</span>
                </label>
              ))}
            </RadioGroup>
          </div>

          {/* Meals per day & Calories */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-gray-200">Meals per day</Label>
              <Select
                value={mealsPerDay}
                onValueChange={(v) => setMealsPerDay(v as MealsPerDay)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="4">4</SelectItem>
                  <SelectItem value="5">5</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label className="text-gray-200">Calorie Target</Label>
              <div className="grid grid-cols-4 gap-2">
                {(['1500', '1800', '2000', 'custom'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setCaloriePreset(v)}
                    className={`px-3 py-2 rounded-lg border text-sm ${
                      caloriePreset === v
                        ? 'border-pink-500 text-pink-300 bg-pink-500/10'
                        : 'border-pink-800/30 text-gray-300 bg-gray-800/40'
                    }`}
                  >
                    {v === 'custom' ? 'Custom' : `${v} kcal`}
                  </button>
                ))}
              </div>
              {caloriePreset === 'custom' && (
                <div className="mt-2">
                  <Input
                    type="number"
                    min={1000}
                    max={3500}
                    placeholder="Enter calories (kcal)"
                    value={customCalories}
                    onChange={(e) => setCustomCalories(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Allergies & Avoid (optional) */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="allergies" className="text-gray-200">
                Allergies (comma-separated)
              </Label>
              <Textarea
                id="allergies"
                placeholder="e.g., peanuts, shellfish, soy (or leave blank)"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="avoid" className="text-gray-200">
                Foods to Avoid
              </Label>
              <Textarea
                id="avoid"
                placeholder="e.g., mushrooms, brinjal, mayo (or leave blank)"
                value={avoidList}
                onChange={(e) => setAvoidList(e.target.value)}
              />
            </div>
          </div>

          {/* File Name Input */}
          <div className="space-y-2">
            <Label htmlFor="fileName" className="text-gray-200">
              Enter File Name for Saving Meal Plan
            </Label>
            <Input
              id="fileName"
              placeholder="e.g., my_weekly_meal_plan"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
            />
          </div>

          {/* Emphasis toggles (visual only for now) */}
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex items-center gap-3 rounded-lg border border-pink-800/30 bg-gray-800/40 p-3">
              <Checkbox
                checked={lowGI}
                onCheckedChange={(v) => setLowGI(Boolean(v))}
              />
              <span className="text-gray-200">Low GI focus (optional)</span>
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-pink-800/30 bg-gray-800/40 p-3">
              <Checkbox
                checked={antiInflammatory}
                onCheckedChange={(v) => setAntiInflammatory(Boolean(v))}
              />
              <span className="text-gray-200">
                Anti-inflammatory emphasis (optional)
              </span>
            </label>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-pink-800/20 bg-gray-900/95 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            You can leave allergies and avoid foods empty if not needed.
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              className="bg-gradient-to-r from-pink-400 to-purple-400 hover:from-pink-500 hover:to-purple-500"
              onClick={handleSubmit}
            >
              Generate Plan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ===========================================================
   Recipe details dialog
   =========================================================== */
function RecipeDialog({
  open,
  onOpenChange,
  recipe,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipe: Recipe;
}) {
  if (!recipe) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="
          sm:max-w-md w-[92vw] md:w-[560px]
          bg-gray-900 border border-pink-800/30 rounded-2xl
        "
      >
        <DialogHeader>
          <DialogTitle className="text-white">{recipe.title}</DialogTitle>
          <DialogDescription className="text-gray-400">
            PCOS-friendly recipe details.
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {/* Quick stats */}
          <div className="flex items-center gap-4 text-sm text-gray-300">
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{recipe.time}</span>
            </div>
            <div className="flex items-center gap-1">
              <span>🔥</span>
              <span>{recipe.calories}</span>
            </div>
          </div>

          {/* Primary Ingredients */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-1">
              Primary Ingredients
            </h4>
            <p className="text-sm text-gray-300">
              {recipe.description}
            </p>
          </div>

          {/* Instructions */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-1">
              Instructions
            </h4>
            <p className="text-sm text-gray-300">
              {recipe.instructions}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
