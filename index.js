import "dotenv/config";
import { Bot, session, Keyboard } from "grammy";
import { conversations, createConversation } from "@grammyjs/conversations";
import { calculateBMR, calculateTDEE } from "./utils.js";

const token = process.env.BOT_TOKEN;
if (!token) throw new Error("BOT_TOKEN is not defined in .env file");

const bot = new Bot(token);

// Налаштування сесій та розмов
bot.use(session({ initial: () => ({ profile: null }) }));
bot.use(conversations());

/**
 * Валідація числа в діапазоні
 */
function isValidNumber(value, min, max) {
    const num = Number(value);
    return !isNaN(num) && num >= min && num <= max;
}

/**
 * Конверсейшн для налаштування профілю
 */
async function setProfile(conversation, ctx) {
    // 1. Вік
    await ctx.reply("Введіть ваш вік (10-100):");
    let age;
    while (true) {
        const newCtx = await conversation.waitFor("message:text");
        if (isValidNumber(newCtx.message.text, 10, 100)) {
            age = Number(newCtx.message.text);
            break;
        }
        await ctx.reply("Будь ласка, введіть коректний вік (число від 10 до 100):");
    }

    // 2. Зріст
    await ctx.reply("Введіть ваш зріст у см (100-250):");
    let height;
    while (true) {
        const newCtx = await conversation.waitFor("message:text");
        if (isValidNumber(newCtx.message.text, 100, 250)) {
            height = Number(newCtx.message.text);
            break;
        }
        await ctx.reply("Будь ласка, введіть коректний зріст (число від 100 до 250):");
    }

    // 3. Вага
    await ctx.reply("Введіть вашу вагу у кг (30-300):");
    let weight;
    while (true) {
        const newCtx = await conversation.waitFor("message:text");
        if (isValidNumber(newCtx.message.text, 30, 300)) {
            weight = Number(newCtx.message.text);
            break;
        }
        await ctx.reply("Будь ласка, введіть коректну вагу (число від 30 до 300):");
    }

    // 4. Стать
    const sexKeyboard = new Keyboard().text("male").text("female").oneTime();
    await ctx.reply("Оберіть вашу стать:", { reply_markup: sexKeyboard });
    let sex;
    while (true) {
        const newCtx = await conversation.waitFor("message:text");
        if (newCtx.message.text === "male" || newCtx.message.text === "female") {
            sex = newCtx.message.text;
            break;
        }
        await ctx.reply("Будь ласка, оберіть варіант: male або female", { reply_markup: sexKeyboard });
    }

    // 5. Активність
    const activityKeyboard = new Keyboard()
        .text("low").text("light").row()
        .text("medium").text("high").oneTime();
    
    await ctx.reply("Оберіть рівень вашої активності:\nlow (1.2)\nlight (1.375)\nmedium (1.55)\nhigh (1.725)", { 
        reply_markup: activityKeyboard 
    });
    
    let activity;
    const activities = ["low", "light", "medium", "high"];
    while (true) {
        const newCtx = await conversation.waitFor("message:text");
        if (activities.includes(newCtx.message.text)) {
            activity = newCtx.message.text;
            break;
        }
        await ctx.reply("Будь ласка, оберіть один з варіантів: low, light, medium, high", { reply_markup: activityKeyboard });
    }

    const bmr = calculateBMR(weight, height, age, sex);
    const tdee = calculateTDEE(bmr, activity);

    const profile = { age, height, weight, sex, activity, bmr, tdee };
    
    // Зберігаємо в сесію через conversation.external для надійності
    await conversation.external((ctx) => {
        ctx.session.profile = profile;
    });

    await ctx.reply(`Профіль збережено! ✅\n\nТвій BMR: ${bmr.toFixed(2)} ккал\nТвій TDEE: ${tdee.toFixed(2)} ккал`, {
        reply_markup: { remove_keyboard: true }
    });
}

bot.use(createConversation(setProfile));

// Обробка помилок
bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`Error while handling update ${ctx.update.update_id}:`);
    console.error(err.error);
});

// Команди
bot.command("start", (ctx) => {
    return ctx.reply(
        "Привіт! 👋 Я ваш персональний асистент для підрахунку калорій.\n\n" +
        "Використовуйте /set_profile, щоб налаштувати свій профіль, або /help для перегляду всіх команд."
    );
});

bot.command("help", (ctx) => {
    return ctx.reply(
        "Доступні команди:\n" +
        "/start - Початок роботи\n" +
        "/set_profile - Налаштувати дані (вік, вага тощо)\n" +
        "/my_profile - Переглянути збережені дані\n" +
        "/joke - Розповісти анекдот\n" +
        "/help - Список команд"
    );
});

bot.command("set_profile", async (ctx) => {
    await ctx.conversation.enter("setProfile");
});

bot.command("my_profile", (ctx) => {
    const profile = ctx.session.profile;
    if (!profile) {
        return ctx.reply("Ви ще не налаштували профіль. Використовуйте /set_profile.");
    }

    return ctx.reply(
        `Твій профіль 👤\n` +
        `Вік: ${profile.age}\n` +
        `Зріст: ${profile.height} см\n` +
        `Вага: ${profile.weight} кг\n` +
        `Стать: ${profile.sex}\n` +
        `Активність: ${profile.activity}\n\n` +
        `BMR: ${profile.bmr.toFixed(2)} ккал\n` +
        `TDEE: ${profile.tdee.toFixed(2)} ккал`
    );
});

bot.command("joke", (ctx) => {
    const jokes = [
        "Чому програмісти люблять темну тему? Бо світло притягує баги! 🪲",
        "Скільки програмістів потрібно, щоб закрутити лампочку? Жодного, це апаратна проблема. 💡",
        "Програміст лягає спати і ставить на тумбочку дві склянки. Одну з водою — на випадок, якщо захоче пити. Другу порожню — на випадок, якщо не захоче. 🥤",
        "Син запитує батька-програміста: \n— Тату, чому сонце щодня встає на сході і сідає на заході? \n— Працює? Нічого не чіпай! ☀️"
    ];
    const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
    return ctx.reply(randomJoke);
});

// Обробка тексту
bot.on("message:text", (ctx) => {
    const message = ctx.message.text.toLowerCase();
    
    if (message === "привіт" || message === "hello" || message === "hi") {
        return ctx.reply("Привіт-привіт! 😊 Як я можу тобі допомогти?");
    }
    
    if (message === "help" || message === "допомога") {
        return ctx.reply("Здається, ти шукаєш допомогу. Спробуй використати команду /help.");
    }

    return ctx.reply("Я не зовсім зрозумів. Спробуй /help.");
});

console.log("Бот успішно запущений...");
bot.start();
