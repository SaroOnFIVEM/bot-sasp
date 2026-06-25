const {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
} = require('discord.js');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

// IDs des salons
const CHANNEL_CREATE_PDC = '1519622339455877210';
const CHANNEL_SESSION_PERMIS = '1519622371340976149';
const CHANNEL_SESSION_SASP = '1519622413648793650';

// IDs des composants
const BTN_CREATE_SESSION = 'pdc_create_session';
const MODAL_CREATE_SESSION = 'pdc_create_modal';
const BTN_REGISTER_SESSION = 'pdc_register';
const MODAL_REGISTER_SESSION = 'pdc_register_modal';

// Nouveaux IDs
const BTN_ACCEPT = 'pdc_accept';
const BTN_REFUSE = 'pdc_refuse';
const MODAL_REFUSE = 'pdc_refuse_modal';

client.once(Events.ClientReady, (c) => {
  console.log(`Connecté en tant que ${c.user.tag}`);
});

// Commande /pdc-setup
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'pdc-setup') {
    const channel = await interaction.guild.channels.fetch(CHANNEL_CREATE_PDC).catch(() => null);
    if (!channel) {
      return interaction.reply({
        content: 'Impossible de trouver le salon "Créer une session PDC".',
        ephemeral: true,
      });
    }

    const button = new ButtonBuilder()
      .setCustomId(BTN_CREATE_SESSION)
      .setLabel('Créer une session PDC')
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(button);

    await channel.send({
      content:
        '<:SASP:1198725572688367718> **San Andreas State Parks**\n' +
        'Pour créer une nouvelle session de permis de chasse, cliquez sur le bouton ci-dessous.',
      components: [row],
    });

    return interaction.reply({
      content: 'Message envoyé.',
      ephemeral: true,
    });
  }
});

// Interactions
client.on(Events.InteractionCreate, async (interaction) => {

  // Bouton : Créer une session
  if (interaction.isButton() && interaction.customId === BTN_CREATE_SESSION) {
    const modal = new ModalBuilder()
      .setCustomId(MODAL_CREATE_SESSION)
      .setTitle('Créer une session PDC');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_date')
          .setLabel('Date de la session')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_time')
          .setLabel('Heure de la session')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_slots')
          .setLabel('Nombre de participants maximum')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  // Modal : Création de session
  if (interaction.isModalSubmit() && interaction.customId === MODAL_CREATE_SESSION) {
    const date = interaction.fields.getTextInputValue('pdc_date');
    const time = interaction.fields.getTextInputValue('pdc_time');
    const slots = interaction.fields.getTextInputValue('pdc_slots');

    const agentName = interaction.member?.displayName || interaction.user.username;

    const channelPermis = await interaction.guild.channels.fetch(CHANNEL_SESSION_PERMIS).catch(() => null);
    const channelSasp = await interaction.guild.channels.fetch(CHANNEL_SESSION_SASP).catch(() => null);

    if (!channelPermis || !channelSasp) {
      return interaction.reply({
        content: 'Erreur : un salon est introuvable.',
        ephemeral: true,
      });
    }

    // Embed institutionnel pour les civils
    const embedCivil = new EmbedBuilder()
      .setColor('#2E7D32')
      .setTitle('<:SASP:1198725572688367718> Session de permis de chasse')
      .addFields(
        { name: '🗓️ Date', value: date, inline: true },
        { name: '⏰ Heure', value: time, inline: true },
        { name: '💰 Tarif', value: '5000$', inline: true },
        { name: '📍 Lieu', value: 'Avant-poste de Roxwood', inline: true },
        { name: '👥 Places disponibles', value: slots, inline: true },
        { name: '👮 Agent responsable', value: agentName, inline: true },
      )
      .setFooter({ text: 'San Andreas State Parks — Division of Wildlife & Forestry' });

    const registerButton = new ButtonBuilder()
      .setCustomId(BTN_REGISTER_SESSION)
      .setLabel("S'inscrire à la session")
      .setStyle(ButtonStyle.Success);

    const rowRegister = new ActionRowBuilder().addComponents(registerButton);

    const civilMessage = await channelPermis.send({
      content: '|| <@&1325903543516921978> ||',
      embeds: [embedCivil],
      components: [rowRegister],
      files: ['https://zupimages.net/up/26/26/fcuf.png'],
    });

    const civilThread = await civilMessage.startThread({
      name: `Session PDC - ${date} ${time}`,
      autoArchiveDuration: 60,
    });

    // Embed SASP
    const embedSasp = new EmbedBuilder()
      .setColor('#2E7D32')
      .setTitle('<:SASP:1198725572688367718> Nouvelle session PDC')
      .addFields(
        { name: 'Date', value: date },
        { name: 'Heure', value: time },
        { name: 'Places', value: slots },
        { name: 'Agent', value: agentName }
      )
      .setFooter({ text: 'San Andreas State Parks — Administration interne' });

    const saspMessage = await channelSasp.send({ embeds: [embedSasp] });

    const saspThread = await saspMessage.startThread({
      name: `Inscriptions PDC - ${date} ${time}`,
      autoArchiveDuration: 1440,
    });

    // Mise à jour du bouton civil
    const newButton = ButtonBuilder.from(registerButton).setCustomId(`${BTN_REGISTER_SESSION}|${saspThread.id}|${civilThread.id}`);
    const newRow = new ActionRowBuilder().addComponents(newButton);

    await civilMessage.edit({ components: [newRow] });

    return interaction.reply({ content: 'Session créée.', ephemeral: true });
  }

  // Bouton : S'inscrire
  if (interaction.isButton() && interaction.customId.startsWith(BTN_REGISTER_SESSION)) {
    const parts = interaction.customId.split('|');
    const saspThreadId = parts[1];
    const civilThreadId = parts[2];

    const modal = new ModalBuilder()
      .setCustomId(`${MODAL_REGISTER_SESSION}|${saspThreadId}|${civilThreadId}`)
      .setTitle("Inscription PDC");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_lastname')
          .setLabel('Nom RP')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_firstname')
          .setLabel('Prénom RP')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('pdc_ssn')
          .setLabel('SSN')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  // Modal : Inscription
  if (interaction.isModalSubmit() && interaction.customId.startsWith(MODAL_REGISTER_SESSION)) {
    const [_, saspThreadId, civilThreadId] = interaction.customId.split('|');

    const lastName = interaction.fields.getTextInputValue('pdc_lastname');
    const firstName = interaction.fields.getTextInputValue('pdc_firstname');
    const ssn = interaction.fields.getTextInputValue('pdc_ssn');

    const saspThread = await interaction.guild.channels.fetch(saspThreadId).catch(() => null);
    const civilThread = await interaction.guild.channels.fetch(civilThreadId).catch(() => null);

    if (!saspThread || !civilThread) {
      return interaction.reply({ content: 'Erreur : thread introuvable.', ephemeral: true });
    }

    // Embed institutionnel SASP
    const embedInscription = new EmbedBuilder()
      .setColor('#2E7D32')
      .setTitle('📥 Nouvelle demande d’inscription')
      .addFields(
        { name: '👤 RP', value: `${firstName} ${lastName}`, inline: true },
        { name: '🆔 SSN', value: ssn, inline: true },
        { name: '🧑‍💻 Discord', value: `<@${interaction.user.id}>`, inline: true },
      )
      .setFooter({ text: 'San Andreas State Parks — Administration interne' });

    const inscriptionMessage = await saspThread.send({
      embeds: [embedInscription],
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`${BTN_ACCEPT}|${interaction.user.id}|${ssn}|${civilThreadId}`)
            .setLabel('Accepter')
            .setStyle(ButtonStyle.Success),

          new ButtonBuilder()
            .setCustomId(`${BTN_REFUSE}|${interaction.user.id}|${ssn}|${civilThreadId}`)
            .setLabel('Refuser')
            .setStyle(ButtonStyle.Danger)
        )
      ]
    });

    return interaction.reply({
      content: 'Votre demande a été envoyée.',
      ephemeral: true,
    });
  }

  // Bouton : Accepter
  if (interaction.isButton() && interaction.customId.startsWith(BTN_ACCEPT)) {
    const [_, civilId, ssn, civilThreadId] = interaction.customId.split('|');

    const civilThread = await interaction.guild.channels.fetch(civilThreadId).catch(() => null);

    await interaction.message.edit({
      content: `<:SASP:1198725572688367718> | **Décision d’inscription**\n<@${civilId}> (SSN : ${ssn}) est **accepté** à la session PDC.`,
      components: []
    });

    if (civilThread) {
      await civilThread.send(
        `<:SASP:1198725572688367718> | **Décision d’inscription**\n<@${civilId}> vous êtes **accepté** à la session PDC.`
      );
    }

    return interaction.reply({ content: 'Candidat accepté.', ephemeral: true });
  }

  // Bouton : Refuser
  if (interaction.isButton() && interaction.customId.startsWith(BTN_REFUSE)) {
    const [_, civilId, ssn, civilThreadId] = interaction.customId.split('|');

    const modal = new ModalBuilder()
      .setCustomId(`${MODAL_REFUSE}|${civilId}|${ssn}|${civilThreadId}`)
      .setTitle("Refuser la session");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('refuse_reason')
          .setLabel('Raison du refus')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  // Modal : Refus
  if (interaction.isModalSubmit() && interaction.customId.startsWith(MODAL_REFUSE)) {
    const [_, civilId, ssn, civilThreadId] = interaction.customId.split('|');
    const reason = interaction.fields.getTextInputValue('refuse_reason');

    const civilThread = await interaction.guild.channels.fetch(civilThreadId).catch(() => null);

    await interaction.message.edit({
      content:
        `<:SASP:1198725572688367718> | **Décision d’inscription**\n` +
        `<@${civilId}> (SSN : ${ssn}) est **refusé** pour la session PDC.\n` +
        `**Raison :** ${reason}`,
      components: []
    });

    if (civilThread) {
      await civilThread.send(
        `<:SASP:1198725572688367718> | **Décision d’inscription**\n` +
        `<@${civilId}> vous êtes **refusé** pour la session PDC.\n` +
        `**Raison :** ${reason}`
      );
    }

    return interaction.reply({ content: 'Candidat refusé.', ephemeral: true });
  }
});

client.login(process.env.TOKEN);