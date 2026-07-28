// src/services/whatsappService.ts
// WhatsApp: mensagens automáticas, chatbot e lembretes de consulta

import { Linking } from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// CONFIGURAÇÃO
// ========================

// Para usar a API do WhatsApp Business:
// Opção 1 (mais simples para Brasil): Z-API — https://z-api.io
// Opção 2: Twilio + WhatsApp Business API
// Opção 3: Evolution API (open source, auto-hospedado)
//
// No início, use o método simples (wa.me) que abre o WhatsApp
// instalado no dispositivo. Depois migre para API quando necessário.

const ZAPI_INSTANCE = 'SUA_INSTANCIA_ZAPI';
const ZAPI_TOKEN = 'SEU_TOKEN_ZAPI';
const ZAPI_BASE = `https://api.z-api.io/instances/${ZAPI_INSTANCE}/token/${ZAPI_TOKEN}`;

// ========================
// ENVIO SIMPLES (sem API)
// Abre o WhatsApp do dispositivo
// ========================

export function openWhatsApp(phone: string, message: string): void {
  const cleanPhone = phone.replace(/\D/g, '');
  const fullPhone = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
  const encodedMessage = encodeURIComponent(message);
  Linking.openURL(`https://wa.me/${fullPhone}?text=${encodedMessage}`);
}

// ========================
// ENVIO VIA API (Z-API)
// Para mensagens automáticas sem abrir o app
// ========================

export async function sendWhatsAppMessage(
  phone: string,
  message: string
): Promise<boolean> {
  try {
    const cleanPhone = phone.replace(/\D/g, '');
    const response = await fetch(`${ZAPI_BASE}/send-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        message,
      }),
    });
    return response.ok;
  } catch (e) {
    console.error('Erro ao enviar WhatsApp:', e);
    return false;
  }
}

export async function sendWhatsAppPDF(
  phone: string,
  pdfUri: string,
  fileName: string,
  caption?: string
): Promise<boolean> {
  try {
    const cleanPhone = phone.replace(/\D/g, '');
    // Converter URI para base64
    const response = await fetch(pdfUri);
    const blob = await response.blob();
    const reader = new FileReader();
    const base64 = await new Promise<string>(resolve => {
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(blob);
    });

    const res = await fetch(`${ZAPI_BASE}/send-document/base64`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        base64,
        fileName,
        caption,
      }),
    });
    return res.ok;
  } catch (e) {
    console.error('Erro ao enviar PDF via WhatsApp:', e);
    return false;
  }
}

// ========================
// TEMPLATES DE MENSAGENS
// ========================

export interface MessageTemplate {
  id: string;
  name: string;
  category: string;
  emoji: string;
  template: (vars: Record<string, string>) => string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  // AGENDAMENTO
  {
    id: 'appointment_confirm',
    name: 'Confirmação de Consulta',
    category: 'Agenda',
    emoji: '📅',
    template: ({ patientName, date, time, dentist, clinic }) =>
      `Olá, *${patientName}*! 😊\n\nLembramos que você tem uma consulta agendada:\n\n📅 *Data:* ${date}\n⏰ *Horário:* ${time}\n👨‍⚕️ *Dentista:* ${dentist}\n📍 *Local:* ${clinic}\n\nPor favor, confirme sua presença respondendo *SIM* ou *NÃO*.\n\n_Em caso de dúvidas, estamos à disposição!_ 🦷`,
  },
  {
    id: 'appointment_reminder_48h',
    name: 'Lembrete 48h antes',
    category: 'Agenda',
    emoji: '⏰',
    template: ({ patientName, date, time, dentist }) =>
      `Olá, *${patientName}*! 👋\n\nSua consulta está chegando!\n\n📅 *${date}* às *${time}*\n👨‍⚕️ *${dentist}*\n\nNão esqueça! Em caso de imprevisto, avise com antecedência. 😊`,
  },
  {
    id: 'appointment_reminder_24h',
    name: 'Lembrete 24h antes (hoje)',
    category: 'Agenda',
    emoji: '🔔',
    template: ({ patientName, time, dentist }) =>
      `Olá, *${patientName}*! 🦷\n\nLembrete: sua consulta é *amanhã* às *${time}* com *${dentist}*.\n\nNos vemos em breve! 😊`,
  },
  {
    id: 'appointment_missed',
    name: 'Paciente Faltou',
    category: 'Agenda',
    emoji: '😔',
    template: ({ patientName, clinic }) =>
      `Olá, *${patientName}*! 😊\n\nSentimos sua falta hoje em nossa consulta.\n\nQueremos reagendar para um horário melhor para você! Quando ficaria bom? 📅\n\nEstamos à disposição!\n_${clinic}_`,
  },
  {
    id: 'appointment_cancelled',
    name: 'Confirmação de Cancelamento',
    category: 'Agenda',
    emoji: '❌',
    template: ({ patientName, date, time }) =>
      `Olá, *${patientName}*!\n\nSua consulta do dia *${date}* às *${time}* foi cancelada conforme solicitado.\n\nQuando quiser remarcar, é só nos chamar! 😊`,
  },
  {
    id: 'appointment_reschedule',
    name: 'Proposta de Remarcação',
    category: 'Agenda',
    emoji: '🔄',
    template: ({ patientName, newDate, newTime }) =>
      `Olá, *${patientName}*!\n\nTemos um horário disponível para você:\n\n📅 *${newDate}* às *${newTime}*\n\nPodemos agendar? Responda *SIM* para confirmar! 😊`,
  },
  // FINANCEIRO
  {
    id: 'payment_reminder',
    name: 'Lembrete de Pagamento',
    category: 'Financeiro',
    emoji: '💰',
    template: ({ patientName, amount, dueDate, clinic }) =>
      `Olá, *${patientName}*! 😊\n\nPassando para informar que você tem um valor de *R$ ${amount}* com vencimento em *${dueDate}*.\n\nPara facilitar, aceitamos:\n💵 Dinheiro\n🔵 PIX\n💳 Cartão\n\nEm caso de dúvidas, entre em contato.\n_${clinic}_`,
  },
  {
    id: 'payment_confirmed',
    name: 'Confirmação de Pagamento',
    category: 'Financeiro',
    emoji: '✅',
    template: ({ patientName, amount }) =>
      `Olá, *${patientName}*! ✅\n\nRecebemos seu pagamento de *R$ ${amount}* com sucesso!\n\nObrigado pela confiança! 😊🦷`,
  },
  // ANIVERSÁRIO
  {
    id: 'birthday',
    name: 'Feliz Aniversário',
    category: 'Relacionamento',
    emoji: '🎂',
    template: ({ patientName, clinic }) =>
      `🎂 *Feliz Aniversário, ${patientName}!*\n\nDesejamos a você um dia muito especial e um ano repleto de saúde, alegrias e muitos sorrisos! 😁\n\nCom carinho,\n_Equipe ${clinic}_ 🦷💙`,
  },
  // REATIVAÇÃO
  {
    id: 'reactivation',
    name: 'Reativação de Paciente',
    category: 'Relacionamento',
    emoji: '👋',
    template: ({ patientName, clinic, months }) =>
      `Olá, *${patientName}*! 😊\n\nFaz um tempo que não nos vemos por aqui! Já faz *${months} meses* desde sua última consulta.\n\nQue tal agendar uma visita de rotina? A prevenção é sempre o melhor remédio! 🦷\n\nEstamos com horários disponíveis. Entre em contato!\n_${clinic}_`,
  },
  // PÓS-CONSULTA
  {
    id: 'post_appointment',
    name: 'Pós-Consulta / Satisfação',
    category: 'Qualidade',
    emoji: '⭐',
    template: ({ patientName, dentist }) =>
      `Olá, *${patientName}*! 😊\n\nEsperamos que esteja se sentindo bem após o atendimento com *${dentist}* hoje!\n\nSua opinião é muito importante para nós. Em uma escala de 0 a 10, qual nota você daria para o atendimento? ⭐\n\n_Em caso de qualquer dúvida ou desconforto, estamos à disposição._`,
  },
  // ORÇAMENTO
  {
    id: 'budget_sent',
    name: 'Orçamento Enviado',
    category: 'Comercial',
    emoji: '💼',
    template: ({ patientName, total }) =>
      `Olá, *${patientName}*! 😊\n\nSegue o orçamento do seu tratamento no valor de *R$ ${total}*.\n\nTemos condições especiais de pagamento! Entre em contato para tirar suas dúvidas ou agendar seu tratamento. 🦷`,
  },
  {
    id: 'budget_expiring',
    name: 'Orçamento Vencendo',
    category: 'Comercial',
    emoji: '⏳',
    template: ({ patientName, expiryDate }) =>
      `Olá, *${patientName}*! 😊\n\nSeu orçamento vence em *${expiryDate}*.\n\nAinda há tempo de garantir as condições especiais! Entre em contato. 🦷`,
  },
];

export const TEMPLATE_CATEGORIES = [...new Set(MESSAGE_TEMPLATES.map(t => t.category))];

// ========================
// FLUXO DO CHATBOT
// ========================

export interface ChatbotMessage {
  from: 'bot' | 'user';
  text: string;
  timestamp: Date;
  options?: string[];
}

export type ChatbotStep =
  | 'greeting'
  | 'main_menu'
  | 'schedule_name'
  | 'schedule_confirm'
  | 'confirm_appointment'
  | 'cancel_appointment'
  | 'talk_human'
  | 'end';

export function getChatbotResponse(
  step: ChatbotStep,
  userInput?: string,
  context?: Record<string, string>
): { text: string; nextStep: ChatbotStep; options?: string[] } {
  const clinic = context?.clinic || 'Dra. Caroline Mendes Odontologia';

  switch (step) {
    case 'greeting':
      return {
        text: `Olá! 😊 Bem-vindo(a) à *${clinic}*!\n\nSou o assistente virtual. Como posso ajudar?`,
        nextStep: 'main_menu',
        options: ['1️⃣ Agendar consulta', '2️⃣ Confirmar consulta', '3️⃣ Cancelar consulta', '4️⃣ Horários disponíveis', '5️⃣ Falar com a equipe'],
      };

    case 'main_menu':
      if (userInput?.includes('1') || userInput?.toLowerCase().includes('agendar')) {
        return {
          text: 'Ótimo! Para agendar, preciso de algumas informações.\n\nQual é o seu *nome completo*?',
          nextStep: 'schedule_name',
        };
      }
      if (userInput?.includes('2') || userInput?.toLowerCase().includes('confirmar')) {
        return {
          text: '✅ Para confirmar sua consulta, preciso do seu *nome completo* ou *CPF*.',
          nextStep: 'confirm_appointment',
        };
      }
      if (userInput?.includes('3') || userInput?.toLowerCase().includes('cancelar')) {
        return {
          text: 'Entendido. Para cancelar, informe seu *nome completo*.',
          nextStep: 'cancel_appointment',
        };
      }
      if (userInput?.includes('4') || userInput?.toLowerCase().includes('horário')) {
        return {
          text: `📅 Nossos horários de atendimento:\n\n*Segunda a Sexta:* 08h às 19h\n*Sábado:* 08h às 13h\n\nPara agendar, responda *1* ou fale com nossa equipe respondendo *5*.`,
          nextStep: 'main_menu',
          options: ['1️⃣ Agendar', '5️⃣ Falar com a equipe'],
        };
      }
      if (userInput?.includes('5') || userInput?.toLowerCase().includes('falar')) {
        return {
          text: '👩‍💼 Vou transferir para nossa equipe. Em instantes alguém irá atendê-lo(a)!\n\n⏳ _Aguarde..._',
          nextStep: 'talk_human',
        };
      }
      return {
        text: `Não entendi. Por favor, escolha uma das opções:\n\n1️⃣ Agendar consulta\n2️⃣ Confirmar consulta\n3️⃣ Cancelar consulta\n4️⃣ Horários\n5️⃣ Falar com a equipe`,
        nextStep: 'main_menu',
      };

    case 'schedule_name':
      return {
        text: `Obrigado, *${userInput}*! 😊\n\nQual procedimento você precisa?\n\n1️⃣ Consulta / Avaliação\n2️⃣ Limpeza\n3️⃣ Restauração\n4️⃣ Extração\n5️⃣ Outro`,
        nextStep: 'schedule_confirm',
      };

    case 'schedule_confirm':
      return {
        text: `Perfeito! ✅\n\nRecebemos sua solicitação de agendamento.\n\nNossa equipe entrará em contato em breve para confirmar data e horário disponíveis. 📅\n\n_Horário de atendimento: seg-sex 8h-19h_`,
        nextStep: 'end',
      };

    case 'confirm_appointment':
      return {
        text: `✅ Vou verificar seu agendamento!\n\nEncontramos uma consulta no sistema. Deseja confirmar?\n\nResponda *SIM* para confirmar ou *NÃO* para cancelar.`,
        nextStep: 'end',
      };

    case 'cancel_appointment':
      return {
        text: `Cancelamento registrado. Sentiremos sua falta! 😊\n\nQuando quiser remarcar, é só nos chamar. Até breve!`,
        nextStep: 'end',
      };

    default:
      return {
        text: `Obrigado por entrar em contato com a *${clinic}*! 😊\n\nAté logo! 🦷`,
        nextStep: 'end',
      };
  }
}

// ========================
// ENVIO EM LOTE (campanhas)
// ========================

export interface BulkMessageResult {
  phone: string;
  name: string;
  success: boolean;
  error?: string;
}

export async function sendBulkMessages(
  contacts: { phone: string; name: string; vars: Record<string, string> }[],
  templateId: string,
  delayMs = 2000 // Delay entre mensagens para não ser bloqueado
): Promise<BulkMessageResult[]> {
  const template = MESSAGE_TEMPLATES.find(t => t.id === templateId);
  if (!template) throw new Error('Template não encontrado');

  const results: BulkMessageResult[] = [];

  for (const contact of contacts) {
    try {
      const message = template.template({ ...contact.vars, patientName: contact.name });
      const success = await sendWhatsAppMessage(contact.phone, message);
      results.push({ phone: contact.phone, name: contact.name, success });

      // Delay entre envios
      await new Promise(resolve => setTimeout(resolve, delayMs));
    } catch (e: any) {
      results.push({ phone: contact.phone, name: contact.name, success: false, error: e.message });
    }
  }

  return results;
}
