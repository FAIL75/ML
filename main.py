import os
import io
import base64
import uuid
import urllib.parse
import numpy as np
import pandas as pd
import cv2
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.ensemble import RandomForestClassifier
from sklearn.multioutput import MultiOutputClassifier
from sklearn.preprocessing import LabelEncoder
from typing import Optional, Any, Dict
import traceback

app = FastAPI(title="FitAI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)

# ==========================================
# PART 1: THE TRAINING ENGINE
# ==========================================
def train_recommendation_model(csv_path):
    df = pd.read_csv(csv_path)

    encoders = {}
    input_cols = ['Hair Color', 'Eye Color', 'Skin Tone', 'Under Tone', 'Torso length', 'Body Proportion']
    output_cols = [c for c in df.columns if c not in input_cols]

    encoded_df = df.copy()
    for col in df.columns:
        le = LabelEncoder()
        encoded_df[col] = le.fit_transform(df[col].astype(str))
        encoders[col] = le

    X = encoded_df[input_cols]
    y = encoded_df[output_cols]

    model = MultiOutputClassifier(RandomForestClassifier(n_estimators=100, random_state=42))
    model.fit(X, y)

    return model, encoders, input_cols, output_cols


# ==========================================
# PART 2: CLASSICAL OPENCV FEATURE EXTRACTION
# ==========================================
class FashionExtractor:
    def __init__(self, image_path):
        self.img = cv2.imread(image_path)
        if self.img is None:
            raise ValueError("Could not read image")
        self.h, self.w = self.img.shape[:2]

    def get_silhouette(self):
        gray = cv2.cvtColor(self.img, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (7, 7), 0)
        _, thresh = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        return thresh

    def analyze_body(self, thresh):
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return "Rectangle", "Balanced"
        cnt = max(contours, key=cv2.contourArea)
        bx, by, bw, bh = cv2.boundingRect(cnt)
        roi = thresh[by:by+bh, bx:bx+bw]

        def get_width(perc):
            row = int(roi.shape[0] * perc)
            if row >= roi.shape[0]:
                row = roi.shape[0] - 1
            return np.sum(roi[row, :] == 255)

        s_width = get_width(0.15)
        w_width = get_width(0.50)
        h_width = get_width(0.75)

        if s_width > h_width * 1.1:
            shape = "Inverted Triangle"
        elif h_width > s_width * 1.1:
            shape = "Triangle"
        elif w_width < s_width * 0.8 and w_width < h_width * 0.8:
            shape = "Hourglass"
        elif w_width > s_width * 0.95 and w_width > h_width * 0.95:
            shape = "Apple"
        else:
            shape = "Rectangle"

        torso_ratio = bh / self.h
        if torso_ratio > 0.6:
            torso = "Long Torso"
        elif torso_ratio < 0.4:
            torso = "Short Torso"
        else:
            torso = "Balanced"

        return shape, torso

    def analyze_colors(self):
        sample_zone = self.img[int(self.h*0.2):int(self.h*0.4), int(self.w*0.4):int(self.w*0.6)]
        if sample_zone.size == 0:
            return "Medium", "Neutral"
        avg_bgr = np.mean(sample_zone, axis=(0, 1))

        brightness = np.mean(avg_bgr)
        if brightness > 200:
            skin = "Very Fair"
        elif brightness > 160:
            skin = "Fair"
        elif brightness > 120:
            skin = "Medium"
        elif brightness > 80:
            skin = "Brown"
        else:
            skin = "Very Dark"

        b, g, r = avg_bgr
        if r > b * 1.2:
            undertone = "Warm"
        elif b > r * 1.05:
            undertone = "Cool"
        else:
            undertone = "Neutral"

        return skin, undertone

    def analyze_eye_color(self):
        eye_zone = self.img[int(self.h*0.15):int(self.h*0.30), int(self.w*0.35):int(self.w*0.65)]
        if eye_zone.size == 0:
            return "Brown"
        avg_bgr = np.mean(eye_zone, axis=(0, 1))
        b, g, r = avg_bgr
        if b > r and b > g:
            return "Blue"
        elif g > r and g > b:
            return "Green"
        elif r > b and r > g and r > 120:
            return "Hazel"
        else:
            return "Brown"

    def analyze_hair_color(self):
        hair_zone = self.img[0:int(self.h*0.15), int(self.w*0.3):int(self.w*0.7)]
        if hair_zone.size == 0:
            return "Black"
        avg_bgr = np.mean(hair_zone, axis=(0, 1))
        brightness = np.mean(avg_bgr)
        b, g, r = avg_bgr
        if brightness > 200:
            return "Blonde"
        elif brightness > 140:
            return "Brown"
        elif r > 100 and g < 80:
            return "Red"
        else:
            return "Black"


# ==========================================
# PART 3: VIRTUAL TRY-ON via Pollinations.ai
# ==========================================
def generate_virtual_tryon_url(shape: str, skin: str, undertone: str, recommended_colors: str, fitting_style: str) -> str:
    """
    Generate a Pollinations.ai image URL for a virtual try-on.
    Free, no API key required, no timeouts.
    """
    prompt = (
        f"A high quality fashion photography shot of a stylish model with {skin} skin tone "
        f"and {undertone} undertones, {shape} body shape, wearing a perfectly fitted {fitting_style} outfit "
        f"in {recommended_colors} colors. Full body shot, clean studio background, soft natural lighting, "
        f"4k, Vogue magazine editorial style, professional fashion photography, elegant and modern."
    )
    encoded_prompt = urllib.parse.quote(prompt)
    return f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=512&height=768&nologo=true"


# ==========================================
# LOAD MODEL AT STARTUP
# ==========================================
CSV_PATH = "recommendations.csv"
_model = None
_encoders = None
_input_cols = None
_output_cols = None

def get_model():
    global _model, _encoders, _input_cols, _output_cols
    if _model is None:
        _model, _encoders, _input_cols, _output_cols = train_recommendation_model(CSV_PATH)
    return _model, _encoders, _input_cols, _output_cols


# ==========================================
# BACKGROUND REMOVAL (rembg)
# ==========================================
def remove_background(image_bytes: bytes) -> bytes:
    try:
        from rembg import remove
        return remove(image_bytes)
    except Exception:
        return image_bytes


# ==========================================
# PREDICTION
# ==========================================
def predict_recommendations(model, encoders, input_cols, output_cols, hair_color, eye_color, skin_tone, undertone, torso, body_shape):
    input_map = {
        'Hair Color': hair_color,
        'Eye Color': eye_color,
        'Skin Tone': skin_tone,
        'Under Tone': undertone,
        'Torso length': torso,
        'Body Proportion': body_shape,
    }

    input_row = []
    for col in input_cols:
        le = encoders[col]
        val = input_map[col]
        known_classes = list(le.classes_)
        if val not in known_classes:
            val = known_classes[0]
        encoded = le.transform([val])[0]
        input_row.append(encoded)

    input_array = np.array(input_row).reshape(1, -1)
    predictions = model.predict(input_array)[0]

    result = {}
    for i, col in enumerate(output_cols):
        le = encoders[col]
        result[col] = le.inverse_transform([predictions[i]])[0]

    return result


# ==========================================
# PYDANTIC SCHEMAS
# ==========================================
class ChatRequest(BaseModel):
    message: str
    context: Optional[Dict[str, Any]] = None


class ChatResponse(BaseModel):
    reply: str


class BodyMetrics(BaseModel):
    body_shape: str
    torso_length: str
    skin_tone: str
    undertone: str
    eye_color: str
    hair_color: str


class FashionRecommendations(BaseModel):
    recommended_colors: str
    avoid_colors: str
    fitting_style: str
    materials: str
    patterns: str
    jewelry_metal: str
    shoes: str
    do_exaggerate: str
    dont_exaggerate: str
    fabric_nature: str


class AnalysisResult(BaseModel):
    processed_image_url: str
    metrics: BodyMetrics
    recommendations: FashionRecommendations
    visualization_prompt: str
    tryon_image_url: str


# ==========================================
# ROUTES
# ==========================================

@app.get("/api/healthz")
def health_check():
    return {"status": "ok"}


@app.post("/api/analyze", response_model=AnalysisResult)
async def analyze_image(
    file: UploadFile = File(...),
    height: Optional[str] = Form(None),
    weight: Optional[str] = Form(None),
):
    try:
        image_bytes = await file.read()

        # Step 1: Remove background
        processed_bytes = remove_background(image_bytes)

        # Step 2: Save image temporarily for CV analysis
        uid = str(uuid.uuid4())
        save_path = f"uploads/{uid}.jpg"
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise HTTPException(status_code=422, detail="Could not decode image")
        cv2.imwrite(save_path, img)

        # Step 3: Feature extraction
        extractor = FashionExtractor(save_path)
        thresh = extractor.get_silhouette()
        body_shape, torso = extractor.analyze_body(thresh)
        skin_tone, undertone = extractor.analyze_colors()
        eye_color = extractor.analyze_eye_color()
        hair_color = extractor.analyze_hair_color()

        # Step 4: Train/load model and predict
        model, encoders, input_cols, output_cols = get_model()
        recs = predict_recommendations(
            model, encoders, input_cols, output_cols,
            hair_color, eye_color, skin_tone, undertone, torso, body_shape
        )

        # Step 5: Build processed image base64 URL
        processed_b64 = base64.b64encode(processed_bytes).decode("utf-8")
        processed_image_url = f"data:image/png;base64,{processed_b64}"

        # Step 6: Build visualization prompt
        visualization_prompt = (
            f"A fashion editorial photo of a person with {body_shape} body shape, "
            f"{skin_tone} skin tone with {undertone} undertones, wearing "
            f"{recs.get('Recommended Fitting Style', 'elegant clothing')} in "
            f"{recs.get('Recommended Clothing Colors', 'tasteful colors')}. "
            f"The outfit features {recs.get('Recommended Patterns', 'classic patterns')} "
            f"in {recs.get('Recommended Materials', 'quality fabrics')}. "
            f"Accessories include {recs.get('Recommended Jewelry Metal', 'metal')} jewelry "
            f"and {recs.get('Recommended Shoes', 'stylish shoes')}. "
            f"Professional fashion photography, high-end magazine style."
        )

        # Step 7: Generate Pollinations.ai virtual try-on URL (no API key, no timeout)
        tryon_image_url = generate_virtual_tryon_url(
            shape=body_shape,
            skin=skin_tone,
            undertone=undertone,
            recommended_colors=recs.get("Recommended Clothing Colors", "earth tones"),
            fitting_style=recs.get("Recommended Fitting Style", "tailored"),
        )

        # Clean up temp file
        try:
            os.remove(save_path)
        except Exception:
            pass

        return AnalysisResult(
            processed_image_url=processed_image_url,
            metrics=BodyMetrics(
                body_shape=body_shape,
                torso_length=torso,
                skin_tone=skin_tone,
                undertone=undertone,
                eye_color=eye_color,
                hair_color=hair_color,
            ),
            recommendations=FashionRecommendations(
                recommended_colors=recs.get("Recommended Clothing Colors", "Neutral tones"),
                avoid_colors=recs.get("Avoid Clothing Colors", "None specified"),
                fitting_style=recs.get("Recommended Fitting Style", "Tailored Fit"),
                materials=recs.get("Recommended Materials", "Cotton"),
                patterns=recs.get("Recommended Patterns", "Solids"),
                jewelry_metal=recs.get("Recommended Jewelry Metal", "Gold"),
                shoes=recs.get("Recommended Shoes", "Any Style"),
                do_exaggerate=recs.get("Do Exaggerate", "Natural features"),
                dont_exaggerate=recs.get("Don't Exaggerate", "Nothing specific"),
                fabric_nature=recs.get("Fabric Nature", "Soft"),
            ),
            visualization_prompt=visualization_prompt,
            tryon_image_url=tryon_image_url,
        )

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        context = request.context or {}
        message = request.message.strip()

        metrics = context.get("metrics", {})
        recs = context.get("recommendations", {})

        body_shape = metrics.get("body_shape", "")
        skin_tone = metrics.get("skin_tone", "")
        undertone = metrics.get("undertone", "")
        fitting_style = recs.get("fitting_style", "")
        recommended_colors = recs.get("recommended_colors", "")

        msg_lower = message.lower()

        if any(word in msg_lower for word in ["color", "colour", "wear", "palette"]):
            if recommended_colors:
                reply = (
                    f"Based on your {skin_tone} skin with {undertone} undertones, "
                    f"your best colors are: {recommended_colors}. "
                    f"These shades will complement your natural coloring beautifully. "
                    f"Wear them close to your face for maximum impact."
                )
            else:
                reply = (
                    "For your coloring, I'd recommend staying within your undertone's palette. "
                    "Warm undertones glow in earthy tones, corals, and warm reds. "
                    "Cool undertones shine in jewel tones, icy blues, and crisp whites."
                )

        elif any(word in msg_lower for word in ["shape", "body", "proportion", "figure"]):
            if body_shape and fitting_style:
                reply = (
                    f"Your {body_shape} body shape is beautiful — and dressing it strategically "
                    f"makes all the difference. The key is {fitting_style}. "
                    f"This creates the most flattering silhouette for your proportions."
                )
            else:
                reply = (
                    "Understanding your body shape helps you dress strategically. "
                    "The goal is always balance — creating visual harmony between shoulders, waist, and hips. "
                    "Upload a photo for a personalized analysis!"
                )

        elif any(word in msg_lower for word in ["dress", "occasion", "party", "work", "casual", "formal", "wedding", "date"]):
            if fitting_style:
                reply = (
                    f"For any occasion, your winning formula is {fitting_style}. "
                    f"For formal events, elevate it with structured fabrics and statement accessories. "
                    f"For casual days, the same silhouette in softer materials keeps you looking polished."
                )
            else:
                reply = (
                    "Great styling is about knowing your silhouette and adapting it to any occasion. "
                    "For work: structured and polished. For weekends: the same shapes in relaxed fabrics."
                )

        elif any(word in msg_lower for word in ["accessory", "accessories", "jewelry", "shoe", "shoes", "bag"]):
            jewelry = recs.get("jewelry_metal", "gold or silver")
            shoes = recs.get("shoes", "any heel height")
            reply = (
                f"Accessories can make or break an outfit. For your coloring, {jewelry} metals "
                f"will harmonize with your skin tone. For shoes, {shoes} work best with your proportions."
            )

        elif any(word in msg_lower for word in ["pattern", "print", "stripe", "floral", "solid"]):
            patterns = recs.get("patterns", "versatile prints")
            reply = (
                f"Pattern choice is powerful. For your body type, {patterns} are most flattering. "
                f"Place patterns where you want to draw attention, and solids where you want to minimize."
            )

        elif any(word in msg_lower for word in ["fabric", "material", "texture", "knit", "silk", "cotton"]):
            materials = recs.get("materials", "quality fabrics")
            fabric = recs.get("fabric_nature", "medium weight")
            reply = (
                f"Fabric choice is as important as cut. For your shape, {materials} work beautifully — "
                f"particularly {fabric} fabrics. These drape correctly over your proportions."
            )

        elif any(word in msg_lower for word in ["hello", "hi", "hey", "help", "start"]):
            reply = (
                "Hello! I'm your personal AI stylist. I can help you with color palettes, "
                "dressing for your body shape, choosing patterns and fabrics, building outfits for any occasion, "
                "and accessory pairing. What would you like to know?"
            )

        elif any(word in msg_lower for word in ["thank", "thanks", "great", "perfect", "amazing"]):
            reply = (
                "You're very welcome! Fashion is all about expressing who you are — "
                "these are guidelines, not rules. The best outfit is always the one that makes you feel confident."
            )

        else:
            if body_shape:
                reply = (
                    f"With your {body_shape} body shape and {skin_tone} skin tone, you have a wonderful palette to work with. "
                    f"The key principles: {fitting_style or 'clothes that fit your proportions'}, "
                    f"colors in the {recommended_colors or 'tones that complement your undertone'} family. "
                    f"Feel free to ask me anything more specific!"
                )
            else:
                reply = (
                    "Upload your photo first so I can analyze your body shape and coloring — "
                    "then I can give you truly tailored recommendations. "
                    "Is there a specific aspect of styling you'd like to explore?"
                )

        return ChatResponse(reply=reply)

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PYTHON_API_PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
