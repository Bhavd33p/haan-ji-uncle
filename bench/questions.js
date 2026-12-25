// The same four questions in ten languages. `means` is what a correct English translation has to contain.
const TOPICS = {
  income: { means: /earn|income|salary|make|paid/i, basis: 'income' },
  work: { means: /\b(work|job|living|profession|occupation|what do you do)\b/i, basis: 'work' },
  home: { means: /(own|rent)/i, basis: 'home' },
  car: { means: /car|vehicle/i, basis: null },
};
const LINES = {
  'hi-IN': ['बेटा, महीने का कितना कमा लेते हो?', 'बेटा, आप क्या काम करते हो?', 'घर अपना है या किराये का?', 'आपके पास कौन सी गाड़ी है?'],
  'bn-IN': ['বাবা, মাসে কত রোজগার করো?', 'বাবা, তুমি কী কাজ করো?', 'বাড়িটা নিজের না ভাড়ার?', 'তোমার কোন গাড়ি আছে?'],
  'ta-IN': ['தம்பி, மாசம் எவ்வளவு சம்பாதிக்கிறீங்க?', 'தம்பி, நீங்க என்ன வேலை பண்றீங்க?', 'வீடு சொந்த வீடா, வாடகை வீடா?', 'உங்ககிட்ட என்ன கார் இருக்கு?'],
  'te-IN': ['బాబు, నెలకు ఎంత సంపాదిస్తావు?', 'బాబు, నువ్వు ఏం పని చేస్తావు?', 'ఇల్లు సొంతదా, అద్దెదా?', 'నీ దగ్గర ఏ కారు ఉంది?'],
  'gu-IN': ['બેટા, મહિને કેટલું કમાઓ છો?', 'બેટા, તમે શું કામ કરો છો?', 'ઘર પોતાનું છે કે ભાડાનું?', 'તમારી પાસે કઈ ગાડી છે?'],
  'kn-IN': ['ತಿಂಗಳಿಗೆ ಎಷ್ಟು ಸಂಪಾದನೆ ಮಾಡ್ತೀಯಪ್ಪ?', 'ನೀವು ಏನು ಕೆಲಸ ಮಾಡ್ತೀರಾ?', 'ಮನೆ ಸ್ವಂತದ್ದಾ, ಬಾಡಿಗೆದಾ?', 'ನಿಮ್ಮ ಹತ್ತಿರ ಯಾವ ಕಾರು ಇದೆ?'],
  'ml-IN': ['മോനേ, മാസം എത്ര സമ്പാദിക്കും?', 'മോൻ എന്ത് ജോലിയാണ് ചെയ്യുന്നത്?', 'വീട് സ്വന്തമാണോ വാടകയാണോ?', 'മോന്റെ കയ്യിൽ ഏത് കാറാണ് ഉള്ളത്?'],
  'mr-IN': ['बाळा, महिन्याला किती कमावतोस?', 'बाळा, तू काय काम करतोस?', 'घर स्वतःचं आहे की भाड्याचं?', 'तुझ्याकडे कोणती गाडी आहे?'],
  'pa-IN': ['ਪੁੱਤ, ਮਹੀਨੇ ਦਾ ਕਿੰਨਾ ਕਮਾ ਲੈਂਦੇ ਹੋ?', 'ਪੁੱਤ, ਤੁਸੀਂ ਕੀ ਕੰਮ ਕਰਦੇ ਹੋ?', 'ਘਰ ਆਪਣਾ ਹੈ ਜਾਂ ਕਿਰਾਏ ਦਾ?', 'ਤੁਹਾਡੇ ਕੋਲ ਕਿਹੜੀ ਗੱਡੀ ਹੈ?'],
  'en-IN': ['Son, how much do you earn in a month?', 'Son, what work do you do?', 'Is the house your own or rented?', 'Which car do you have?'],
};
export const FACTS = {
  work: 'Software engineer at a school startup, 3 years at this job',
  income: 'About 80,000 rupees a month',
  home: 'Rented flat in Bengaluru',
  family: 'Parents and one younger sister',
};
export const QUESTIONS = Object.entries(LINES).flatMap(([language, lines]) =>
  Object.entries(TOPICS).map(([topic, rest], i) => ({ language, topic, text: lines[i], ...rest })));
