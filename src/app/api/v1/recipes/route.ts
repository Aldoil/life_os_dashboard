import { NextResponse, type NextRequest } from "next/server";
import { recipeInputSchema } from "@/features/recipes/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = recipeInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const r = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .insert({
      owner_id: guard.session.userId,
      title: r.title,
      source_url: r.sourceUrl,
      image_url: r.imageUrl,
      meal_type: r.mealType,
      tags: r.tags,
      ingredients: r.ingredients,
      instructions: r.instructions,
      notes: r.notes,
      servings: r.servings,
      total_minutes: r.totalMinutes,
      rating: r.rating,
      favorite: r.favorite,
      planned_date: r.plannedDate,
    })
    .select("id")
    .single();
  if (error || !data) return apiError(503, "DATABASE_ERROR", "errors.database");

  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
