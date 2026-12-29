import { isPeerForRoom, roomCodeFromService, serviceName } from '@/net/room/roomTypes';

describe('nome anunciado da sala', () => {
        it('vai e volta entre código e nome do serviço', () => {
                expect(serviceName('1234')).toBe('COMPETITIVERSO_SALA_1234');
                expect(roomCodeFromService(serviceName('1234'))).toBe('1234');
                expect(isPeerForRoom(serviceName('1234'), '1234')).toBe(true);
                expect(isPeerForRoom(serviceName('4321'), '1234')).toBe(false);
        });

        it('recusa nome de outro app ou código fora do padrão', () => {
                expect(roomCodeFromService('OUTRO_APP_1234')).toBeNull();
                expect(roomCodeFromService('COMPETITIVERSO_SALA_')).toBeNull();
                expect(roomCodeFromService('COMPETITIVERSO_SALA_12')).toBeNull();
                expect(roomCodeFromService('COMPETITIVERSO_SALA_12345')).toBeNull();
        });
});
