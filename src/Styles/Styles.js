import styled from "styled-components";

export const HomeContainer = styled.div`
  position: relative;
  z-index: 1;
  backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  margin: 10px auto 0;
  width: 100%;
  max-width: 820px;
  box-sizing: border-box;
  padding: 20px 28px 48px 28px;

  h1 {
    font-size: 35px;
    text-align: center;
    color: white;
  }

  @media screen and (max-width: 450px) {
    margin-top: 0;
    border-radius: 14px;
    padding: 14px 10px 48px 10px;

    h1 {
      margin-top: 0;
      font-size: 28px;
    }
  }
`;
